# ApazPlayer

**Give your ambitions wings.**

ApazPlayer is a media player for **PS5, Android (including Android TV / Google TV) and Windows**, with the same clean interface on every device, designed for comfortable use with a TV remote or a controller.

> **ApazPlayer is a player. It does not provide, host or sell any content.** You add your own sources (M3U playlists or Xtream accounts) and you are responsible for having the right to use them.

## Downloads

Every platform has its own release on the [Releases page](https://github.com/dosclinique-code/apazplayer/releases), with SHA-256 checksums.

| Platform | Latest release | Package | Status |
| --- | --- | --- | --- |
| Windows 10/11 (x64) | [Windows 0.8.3](https://github.com/dosclinique-code/apazplayer/releases/tag/windows-v0.8.3) | Installer and portable `.exe` | Release |
| Android 8+ / Android TV / Google TV | [Android 0.4.0](https://github.com/dosclinique-code/apazplayer/releases/tag/android-v0.4.0) | `.apk` | Test build |
| PS5 | [PS5 0.3.1](https://github.com/dosclinique-code/apazplayer/releases/tag/ps5-v0.3.1) | `PPSA88127` folder in a `.zip` | Release, see the PS5 notes below |

Builds are not signed by a store. Install over the previous version to keep your data; do not uninstall first.

## Features

- Home, Live TV, Movies, Series and Favorites in one interface.
- Resume where you left off, with separate history for movies/episodes and live channels.
- Next episode, with automatic chaining (on by default, can be turned off in Settings).
- Preferred audio and subtitle languages remembered on each device.
- TV guide ("Now / Next") when your source provides one.
- Clear playback error messages.
- Interface languages: French and English on Windows (Settings → Your playback → App language); French, English, Spanish, Portuguese and Arabic (right-to-left supported) on PS5.
- Your sources, favorites and history stay on your device.

### Windows shortcuts

`A` audio tracks · `S` subtitles · `N` next episode · `F` / `F11` fullscreen · `Esc` leave fullscreen.

## Add a source

1. Open **Sources → Add a source**.
2. Choose **M3U playlist** or **Xtream account**.
3. Paste the playlist URL (or pick a local file), or enter server, username and password.
4. Click **Verify and add**. The first import can take up to a minute.

A refused connection or an invalid import never replaces a source you already saved.

## PS5 notes

The PS5 package is an unsigned homebrew build, not a PKG and not distributed through the PlayStation Store. It requires a console that can already run homebrew applications. Running unofficial software may go against Sony's terms of service; use it at your own risk. The PS5 port is based on [ProsperoTV](https://github.com/ThatGuyKalvin/ProsperoTV) (GPL-3.0-or-later). See the notices included in the package.

## Run from source (Windows)

```powershell
python server.py
```

Or double-click `Lancer-ApazPlayer.cmd`, then open <http://127.0.0.1:4174/>. Python 3.10+ is enough; no extra package is needed. The service only listens on `127.0.0.1`.

### Build the Windows app

```powershell
npm install
npm run windows:build
```

The build uses a local Python runtime and an mpv build placed in `.tooling/desktop/` (not versioned); see `desktop/README.md`.

### Tests

```powershell
python -m unittest discover -s tests -v
npm run test:ui
```

The tests use a local fake provider and no real account.

## Privacy

Sources, credentials, stream links and catalogues are encrypted on the device (Windows DPAPI on Windows) and are never sent by the catalogue API or stored in `localStorage`. Do not share your local `.local` folder.

## More documentation

- [Android project](android/README.md)
- [Mobile pairing guide](MOBILE.md) (French)
- [Design and architecture notes](CONCEPTION.md) (French)

## Licenses

Third-party components keep their own licenses (mpv, FFmpeg, Electron, ProsperoTV and others); see the notices shipped with each package and `desktop/licenses/`.
