# ApazPlayer for iPhone, iPad & Apple Silicon Mac (iOS / iPadOS)

Native Swift wrapper hosting the responsive ApazPlayer UI (`design/`) inside `WKWebView`, paired with native Apple playback (`AVPlayerViewController`, ready for `MobileVLCKit` for MKV/TS/AC3) and `LicenseClient.swift` synced with `https://panel.apazplayer.com`.

## Build & Run (macOS + Xcode 15/16)

1. Prepare bundled web assets from the repository root:
   ```bash
   python3 ios/prepare_assets.py
   ```
2. Generate the Xcode project with [XcodeGen](https://github.com/yonaskolb/XcodeGen):
   ```bash
   brew install xcodegen
   cd ios && xcodegen generate
   open ApazPlayer.xcodeproj
   ```
3. In Xcode → Signing & Capabilities, select your **Apple Developer Team** (`fr.apaz.player.ios`).
4. **Optional (recommended before App Store release):** add `MobileVLCKit` or `KSPlayer` via Swift Package Manager to handle `.ts`, `.mkv`, AC3/EAC3, and multi-audio tracks alongside HLS.
5. Product → Archive → Distribute to **TestFlight / App Store Connect** (covers **iPhone, iPad, and Apple Silicon Mac** in one submission).

## App Store Review Checklist
- App ships 100% empty (no preloaded channels, playlists, or media).
- No external payment links inside the iOS binary (either Apple In-App Purchase or external device activation with no payment UI in-app).
- Provide a short review note + demo M3U test URL (e.g. Big Buck Bunny HLS) in App Store Connect.
