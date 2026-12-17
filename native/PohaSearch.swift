import Foundation
import Accelerate
import SQLite3
import MLX
import MLXNN
import MLXEmbedders
import Tokenizers
import React

private enum SearchError: Error { case invalidWeights, invalidIndex, database }

private let assetRelease = Result { try OfflineAssets.bundled() }

// Weight words that identify a particular passage more than repeated lesson terms.
// With no matching terms the caller preserves textbook order.
private func lessonScores(_ query: String, _ passages: [String]) -> [Float] {
    guard passages.count > 1 else { return Array(repeating: 0, count: passages.count) }
    func words(_ text: String) -> Set<String> {
        let normalized = text.lowercased().replacingOccurrences(of: "ي", with: "ی")
            .replacingOccurrences(of: "ك", with: "ک")
        return Set(normalized.components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty })
    }
    let terms = words(query)
    let matches = passages.map { words($0).intersection(terms) }
    var scores = Array(repeating: Float(0), count: matches.count)
    for term in terms.sorted() {
        let indices = matches.indices.filter { matches[$0].contains(term) }
        for i in indices { scores[i] += 1 / Float(indices.count) }
    }
    return scores
}

private actor TextbookIndex {
    private func embedding(_ query: String, root: URL) async throws -> [Float] {
        let dir = root.appending(path: "embedding")
        let tokenizer = try await AutoTokenizer.from(modelFolder: dir)
        let config = try JSONDecoder().decode(Gemma3Configuration.self,
            from: Data(contentsOf: dir.appending(path: "config.json")))
        let model = EmbeddingGemma(config)
        let backbone = try MLX.loadArrays(url: dir.appending(path: "model.safetensors"))
        var weights = Dictionary(uniqueKeysWithValues: backbone.map { ("model." + $0.key, $0.value) })
        // The original sentence-transformers checkpoint stores both projections separately.
        for i in 0...1 {
            let file = dir.appending(path: "\(i + 2)_Dense/model.safetensors")
            guard let tensor = try MLX.loadArrays(url: file)["linear.weight"] else {
                throw SearchError.invalidWeights
            }
            weights["dense.\(i).weight"] = tensor
        }
        let parameters = ModuleParameters.unflattened(model.sanitize(weights: weights))
        try model.update(parameters: parameters, verify: [.all])
        model.train(false)
        let ids = tokenizer.encode(text: "task: search result | query: " + query, addSpecialTokens: true)
        let input = MLXArray(Array(ids.prefix(2048))).reshaped(1, -1)
        let mask = MLXArray(Array(repeating: true, count: min(2048, ids.count))).reshaped(1, -1)
        let output = model(input, positionIds: nil, tokenTypeIds: nil, attentionMask: mask)
        guard let pooled = output.pooledOutput else { throw SearchError.invalidWeights }
        let values = Array(pooled.asArray(Float.self).prefix(256))
        let norm = sqrt(vDSP.dot(values, values))
        guard values.count == 256, norm > 0, norm.isFinite else { throw SearchError.invalidWeights }
        return values.map { $0 / norm }
    }

    func search(_ query: String, filters: NSDictionary) async throws -> [[String: Any]] {
        let assets = try assetRelease.get()
        let root = try assets.activate(in: .applicationSupportDirectory)
        let isLesson = filters["book"] is String && filters["start"] is String
        var database: OpaquePointer?
        defer { sqlite3_close(database) }
        guard sqlite3_open_v2(root.appending(path: "metadata.sqlite").path, &database,
                              SQLITE_OPEN_READONLY, nil) == SQLITE_OK else { throw SearchError.database }
        var clauses = [String]()
        var args = [String]()
        for (name, expr) in [("book", "book_id = ?"), ("grade", "grade = ?"), ("subject", "subject = ?"),
                              ("start", "json_extract(metadata_json,'$.start_char') >= CAST(? AS INTEGER)"),
                              ("end", "json_extract(metadata_json,'$.start_char') < CAST(? AS INTEGER)")] {
            if let value = filters[name] as? String {
                clauses.append(expr)
                args.append(value)
            }
        }
        let predicate = clauses.isEmpty ? "" : " WHERE " + clauses.joined(separator: " AND ")
        var rows: OpaquePointer?
        defer { sqlite3_finalize(rows) }
        let columns = isLesson ? "vector_row, text" : "vector_row"
        guard sqlite3_prepare_v2(database, "SELECT " + columns + " FROM chunks" + predicate, -1, &rows, nil) == SQLITE_OK
        else { throw SearchError.database }
        for (i, value) in args.enumerated() {
            sqlite3_bind_text(rows, Int32(i + 1), value, -1, unsafeBitCast(-1, to: sqlite3_destructor_type.self))
        }
        var passages = [String]()
        var ranked = [(row: Int32, score: Float)]()
        while true {
            let result = sqlite3_step(rows)
            if result == SQLITE_DONE { break }
            guard result == SQLITE_ROW else { throw SearchError.database }
            let row = sqlite3_column_int(rows, 0)
            ranked.append((row, 0))
            if isLesson {
                guard let text = sqlite3_column_text(rows, 1) else { throw SearchError.database }
                passages.append(String(cString: text))
            }
        }
        if isLesson {
            // The reader already narrows the search to a single section. Avoid loading
            // a second model alongside WebKit and the 5.3 GB tutor mapping.
            let scores = lessonScores(query, passages)
            for i in ranked.indices { ranked[i].score = scores[i] }
        } else {
            defer { Memory.clearCache() }
            let vector = try await embedding(query, root: root)
            let data = try Data(contentsOf: root.appending(path: "vectors.bin"), options: .mappedIfSafe)
            let rowBytes = vector.count * MemoryLayout<Float>.stride
            guard Int64(data.count) == assets.sizes["vectors.bin"], data.count.isMultiple(of: rowBytes)
            else { throw SearchError.invalidIndex }
            let rowCount = data.count / rowBytes
            try data.withUnsafeBytes { (bytes: UnsafeRawBufferPointer) in
                let base = bytes.bindMemory(to: Float.self).baseAddress!
                for i in ranked.indices {
                    let row = Int(ranked[i].row)
                    guard row >= 0, row < rowCount else { throw SearchError.invalidIndex }
                    vDSP_dotpr(base + row * vector.count, 1, vector, 1, &ranked[i].score, vDSP_Length(vector.count))
                }
            }
        }
        ranked.sort { $0.score == $1.score ? $0.row < $1.row : $0.score > $1.score }
        var item: OpaquePointer?
        defer { sqlite3_finalize(item) }
        let sql = """
          SELECT chunk_id,book_id,json_extract(metadata_json,'$.book_title'),grade,language,
                 heading,start_line,end_line,text FROM chunks WHERE vector_row = ?
          """
        guard sqlite3_prepare_v2(database, sql, -1, &item, nil) == SQLITE_OK else { throw SearchError.database }
        func string(_ col: Int32) -> String {
            guard let value = sqlite3_column_text(item, col) else { return "" }
            return String(cString: value)
        }
        var sources = [[String: Any]]()
        for hit in ranked {
            sqlite3_reset(item)
            sqlite3_bind_int(item, 1, hit.row)
            guard sqlite3_step(item) == SQLITE_ROW else { throw SearchError.database }
            let body = string(8)
            guard body.split(separator: "\n").contains(where: { !$0.hasPrefix("#") }) else { continue }
            sources.append(["chunk_id": string(0), "book_id": string(1), "book_title": string(2),
                            "grade": Int(sqlite3_column_int(item, 3)), "language": string(4),
                            "heading": string(5), "start_line": Int(sqlite3_column_int(item, 6)),
                            "end_line": Int(sqlite3_column_int(item, 7)), "text": body])
            if sources.count == 5 { break }
        }
        return sources
    }
}

@objc(PohaSearch)
final class PohaSearch: NSObject {
    private let index = TextbookIndex()
    override init() {
        super.init()
        // A first launch may precede the USB transfer. Status and search retry
        // activation and report errors once the student needs the tutor.
        _ = try? assetRelease.get().activate(in: .applicationSupportDirectory)
    }

    @objc static func requiresMainQueueSetup() -> Bool { false }

    @objc func constantsToExport() -> [AnyHashable: Any] {
        ["verifyTutor": ProcessInfo.processInfo.environment["POHA_VERIFY"] == "1"]
    }

    @objc(status:reject:)
    func status(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        do {
            let assets = try assetRelease.get()
            let root = try assets.activate(in: .applicationSupportDirectory)
            resolve(["books": assets.books, "model": root.appending(path: assets.model).path])
        } catch { reject("assets", String(describing: error), error) }
    }

    @objc(search:filters:resolve:reject:)
    func search(_ query: String, filters: NSDictionary, resolve: @escaping RCTPromiseResolveBlock,
                reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do { resolve(try await index.search(query, filters: filters)) }
            catch { reject("search", String(describing: error), error) }
        }
    }
}
