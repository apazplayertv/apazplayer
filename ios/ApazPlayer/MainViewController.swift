import UIKit
import WebKit
import AVKit

/// Main iPhone / iPad ViewController hosting the responsive ApazPlayer UI in WKWebView
/// and delegating video playback to native AVPlayerViewController (swap-in MobileVLCKit for MKV/TS/AC3).
final class MainViewController: UIViewController, WKScriptMessageHandler {
    private var webView: WKWebView!
    private let licenseClient = LicenseClient()
    private var playerVC: AVPlayerViewController?
    private var timeObserver: Any?

    override var prefersStatusBarHidden: Bool { false }
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 2/255, green: 5/255, blue: 13/255, alpha: 1)

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name: "apazPlayer")
        config.userContentController.add(self, name: "apazLicense")

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = false
        webView.backgroundColor = view.backgroundColor
        webView.scrollView.contentInsetAdjustmentBehavior = .automatic
        view.addSubview(webView)

        if let indexURL = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "WebAssets") {
            webView.loadFileURL(indexURL, allowingReadAccessTo: indexURL.deletingLastPathComponent())
        }

        licenseClient.registerOrRefresh { _ in }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let dict = message.body as? [String: Any],
              let action = dict["action"] as? String else { return }

        if message.name == "apazPlayer" {
            if action == "play", let payload = dict["payload"] as? [String: Any],
               let urlStr = payload["url"] as? String, let streamURL = URL(string: urlStr) {
                presentNativePlayer(url: streamURL)
            } else if action == "close" {
                dismissNativePlayer()
            }
        }
    }

    private func presentNativePlayer(url: URL) {
        let player = AVPlayer(url: url)
        let vc = AVPlayerViewController()
        vc.player = player
        vc.entersFullScreenWhenPlaybackBegins = true
        vc.exitsFullScreenWhenPlaybackEnds = true
        self.playerVC = vc

        let interval = CMTime(seconds: 5, preferredTimescale: 1)
        timeObserver = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { [weak self] time in
            let pos = time.seconds.isFinite ? time.seconds : 0
            let dur = player.currentItem?.duration.seconds ?? 0
            let safeDur = dur.isFinite ? dur : 0
            self?.webView.evaluateJavaScript("window.__apazPlayerProgress?.(\(pos), \(safeDur), false)")
        }

        present(vc, animated: true) {
            player.play()
        }
    }

    private func dismissNativePlayer() {
        if let obs = timeObserver, let p = playerVC?.player {
            p.removeTimeObserver(obs)
            timeObserver = nil
        }
        playerVC?.player?.pause()
        playerVC?.dismiss(animated: true) { [weak self] in
            self?.playerVC = nil
            self?.webView.evaluateJavaScript("window.__apazPlayerState?.(false)")
        }
    }
}
