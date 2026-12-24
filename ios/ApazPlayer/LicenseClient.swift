import Foundation
import CryptoKit
import UIKit

/// Native iOS / iPadOS license & playlist sync client for https://panel.apazplayer.com
final class LicenseClient {
    static let panelURL = "https://panel.apazplayer.com"
    private let cacheURL: URL
    private let fingerprint: String
    private let platform: String

    init() {
        self.platform = UIDevice.current.userInterfaceIdiom == .pad ? "ipados" : "ios"
        let docs = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        try? FileManager.default.createDirectory(at: docs, withIntermediateDirectories: true)
        self.cacheURL = docs.appendingPathComponent("license_cache.json")
        self.fingerprint = Self.computeFingerprint(in: docs)
    }

    private static func computeFingerprint(in dir: URL) -> String {
        let seedURL = dir.appendingPathComponent("device_seed.txt")
        let raw: String
        if let idfv = UIDevice.current.identifierForVendor?.uuidString, !idfv.isEmpty {
            raw = "apple:\(idfv)"
        } else if let existing = try? String(contentsOf: seedURL, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines), !existing.isEmpty {
            raw = "seed:\(existing)"
        } else {
            let generated = UUID().uuidString.replacingOccurrences(of: "-", with: "")
            try? generated.write(to: seedURL, atomically: true, encoding: .utf8)
            raw = "seed:\(generated)"
        }
        let digest = SHA256.hash(data: Data(raw.utf8))
        return digest.map { String(format: "%02x", $0) }.joined()
    }

    func registerOrRefresh(completion: @escaping (Result<[String: Any], Error>) -> Void) {
        guard let url = URL(string: "\(Self.panelURL)/api/v1/device/register") else { return }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.timeoutInterval = 15
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("ApazPlayer/0.9.5 iOS", forHTTPHeaderField: "User-Agent")

        let body: [String: Any] = [
            "fingerprint": fingerprint,
            "platform": platform,
            "app_version": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0.9.5"
        ]
        req.httpBody = try? JSONSerialization.data(withJSONObject: body)

        URLSession.shared.dataTask(with: req) { [weak self] data, _, error in
            if let error = error {
                if let cached = self?.readCache() {
                    completion(.success(cached))
                } else {
                    completion(.failure(error))
                }
                return
            }
            guard let data = data,
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                completion(.failure(NSError(domain: "ApazLicense", code: -1)))
                return
            }
            try? data.write(to: self?.cacheURL ?? URL(fileURLWithPath: "/dev/null"), options: .atomic)
            completion(.success(json))
        }.resume()
    }

    func readCache() -> [String: Any]? {
        guard let data = try? Data(contentsOf: cacheURL),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return nil
        }
        return json
    }
}
