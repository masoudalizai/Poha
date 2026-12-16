import Foundation
import Darwin

/// The signed app embeds the same release description that the USB installer checks.
struct OfflineAssets: Decodable {
    let layout: String
    let active: String
    let incoming: String
    let model: String
    let books: Int
    let sizes: [String: Int64]

    enum Failure: Error { case missingRelease, incompleteTransfer }

    static func bundled() throws -> Self {
        guard let json = Bundle.main.object(forInfoDictionaryKey: "PohaAssetRelease") as? String else {
            throw Failure.missingRelease
        }
        return try JSONDecoder().decode(Self.self, from: Data(json.utf8))
    }

    private func attributes(_ url: URL) throws -> [FileAttributeKey: Any]? {
        do {
            return try FileManager.default.attributesOfItem(atPath: url.path)
        } catch let error as CocoaError where error.code == .fileReadNoSuchFile || error.code == .fileNoSuchFile {
            return nil
        }
    }

    private func regularFile(_ url: URL, bytes: Int64) throws -> Bool {
        let attrs = try attributes(url)
        return attrs?[.type] as? FileAttributeType == .typeRegular &&
            (attrs?[.size] as? NSNumber)?.int64Value == bytes
    }

    private func complete(_ directory: URL) throws -> Bool {
        guard try attributes(directory)?[.type] as? FileAttributeType == .typeDirectory else { return false }
        let marker = directory.appending(path: "ready")
        guard try regularFile(marker, bytes: Int64(layout.utf8.count)),
              try Data(contentsOf: marker) == Data(layout.utf8) else { return false }
        for (path, bytes) in sizes {
            guard try regularFile(directory.appending(path: path), bytes: bytes) else { return false }
        }
        return true
    }

    private static let lock = NSLock()

    func activate(in support: URL) throws -> URL {
        Self.lock.lock()
        defer { Self.lock.unlock() }
        let current = support.appending(path: active)
        let staged = support.appending(path: incoming)
        let replace = try !complete(current)
        if replace {
            guard try complete(staged) else { throw Failure.incompleteTransfer }
        }

        var selected = replace ? staged : current
        var options = URLResourceValues()
        options.isExcludedFromBackup = true
        try selected.setResourceValues(options)
        if replace {
            // Both directories are siblings. A single filesystem operation publishes
            // the verified copy or leaves both names untouched, even across a crash.
            let flags = try attributes(current) == nil ? RENAME_EXCL : RENAME_SWAP
            guard renamex_np(staged.path, current.path, UInt32(flags)) == 0 else {
                throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO)
            }
        }
        return current
    }
}
