import Foundation
import Accelerate
import SQLite3
import MLX
import MLXNN
import MLXEmbedders
import Tokenizers
import React

private enum SearchError: Error { case invalidWeights, invalidIndex, database }

private let activeAssets = URL.applicationSupportDirectory.appending(path: ".poha-v9")

private actor TextbookIndex {
    private let root = activeAssets
    private var encoder: (EmbeddingGemma, any Tokenizers.Tokenizer)?

    private func embedding(_ query: String) async throws -> [Float] {
        let dir = root.appending(path: "embedding")
        if encoder == nil {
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
            encoder = (model, tokenizer)
        }
        guard let (model, tokenizer) = encoder else { throw SearchError.invalidWeights }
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
        let vector = try await embedding(query)
        let data = try Data(contentsOf: root.appending(path: "vectors.bin"), options: .mappedIfSafe)
        guard data.count == 19404 * 1024 else { throw SearchError.invalidIndex }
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
        guard sqlite3_prepare_v2(database, "SELECT vector_row FROM chunks" + predicate, -1, &rows, nil) == SQLITE_OK
        else { throw SearchError.database }
        for (i, value) in args.enumerated() {
            sqlite3_bind_text(rows, Int32(i + 1), value, -1, unsafeBitCast(-1, to: sqlite3_destructor_type.self))
        }
        var ranked = [(row: Int32, score: Float)]()
        try data.withUnsafeBytes { (bytes: UnsafeRawBufferPointer) in
            let base = bytes.bindMemory(to: Float.self).baseAddress!
            while true {
                let result = sqlite3_step(rows)
                if result == SQLITE_DONE { break }
                guard result == SQLITE_ROW else { throw SearchError.database }
                let row = sqlite3_column_int(rows, 0)
                guard (0..<19404).contains(row) else { throw SearchError.invalidIndex }
                var score: Float = 0
                vDSP_dotpr(base + Int(row) * 256, 1, vector, 1, &score, 256)
                ranked.append((row, score))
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
    @objc static func requiresMainQueueSetup() -> Bool { false }

    @objc func constantsToExport() -> [AnyHashable: Any] {
        ["verifyTutor": ProcessInfo.processInfo.environment["POHA_VERIFY"] == "1"]
    }

    @objc(status:reject:)
    func status(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        let manager = FileManager.default
        let staged = URL.applicationSupportDirectory.appending(path: ".poha-v9.incoming")
        let activate = !manager.fileExists(atPath: activeAssets.path)
        var dir = activate ? staged : activeAssets
        let model = "gemma-4-E4B-pedagogy1K.Q4_K_M.gguf"
        let expected = ["vectors.bin": 19869696, "metadata.sqlite": 69472256,
                        "embedding/tokenizer.json": 1, "embedding/model.safetensors": 1,
                        "embedding/2_Dense/model.safetensors": 1, "embedding/3_Dense/model.safetensors": 1]
        do {
            guard try String(contentsOf: dir.appending(path: "ready"), encoding: .utf8) == "v9-staged" else {
                throw SearchError.invalidWeights
            }
            var options = URLResourceValues()
            options.isExcludedFromBackup = true
            try dir.setResourceValues(options)
            // The USB installer checks SHA-256. Catch incomplete transfers here.
            let bytes = try dir.appending(path: model).resourceValues(forKeys: [.fileSizeKey]).fileSize
            guard bytes == 5_331_575_232 else { throw SearchError.invalidWeights }
            for (file, size) in expected {
                let actual = try dir.appending(path: file).resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
                guard size == 1 ? actual > 0 : actual == size else { throw SearchError.invalidIndex }
            }
            // Same-volume rename publishes the complete set without touching the legacy .poha folder.
            if activate { try manager.moveItem(at: staged, to: activeAssets) }
            resolve(["books": 67, "model": activeAssets.appending(path: model).path])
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
