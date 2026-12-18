<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="96" alt="Tundra icon" />
</p>

<h1 align="center">Tundra</h1>

<p align="center">
  A clean, local music player for your own files, with an equalizer, 11 themes and a two-deck DJ mode.<br/>
  No accounts, no streaming, no tracking. Your music stays on your computer.
</p>

<p align="center">
  <b>English</b> · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="Tundra home screen" />
</p>

## Features

**Library**
- Scans a folder of MP3, FLAC, M4A/AAC, OGG, OPUS and WAV files and reads their tags and cover art
- Browse by songs, albums and artists, with instant search that ignores accents
- Only new or changed files are re-read, so opening the app is fast even with big libraries

**Playback**
- Queue with *play next* and *add to queue*, shuffle and repeat (all / one)
- Playlists you create, rename and fill from the right-click menu
- 3-band equalizer (bass, mid, treble) with presets
- Media keys and the Windows "now playing" panel, with cover art
- Remembers your queue, song and position between sessions

**DJ mode**
- Two decks with colored 3-band waveforms (lows, mids and highs)
- Automatic BPM and beat-grid detection, **SYNC** to match tempo and phase
- CUE, 4 hot cues, beat loops (1–16), pitch (±8 / ±16 / ±50 %) and nudge
- Mixer with trim, 3-band EQ with kill switches, filter, beat-synced echo, channel faders, level meters and a crossfader
- A built-in step-by-step guide for first-time DJs

**Look and feel**
- 11 themes plus *Automatic*: Ice, Ice Night, Black, White, Purple, Lavender, Blue, Green, Sunset, Neon and Pink
- English and Spanish interface

<p align="center">
  <img src="docs/screenshots/dj.png" alt="DJ mode with two decks and the mixer" />
</p>

<table>
  <tr>
    <td><img src="docs/screenshots/album.png" alt="Album view, Sunset theme" /></td>
    <td><img src="docs/screenshots/playlist.png" alt="Playlist with the queue open, Purple theme" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/themes-black.png" alt="Artist view, Black theme" /></td>
    <td><img src="docs/screenshots/dj-hielo.png" alt="DJ mode, Ice theme, in Spanish" /></td>
  </tr>
</table>

## Download

Get the installer for your system from the [Releases](../../releases) page.

> **Windows:** the installer is not code-signed yet, so SmartScreen may warn you. Click *More info → Run anyway*.
> **macOS / Linux:** builds are produced automatically but have been tested less than the Windows version. Bug reports are welcome.

## Keyboard shortcuts

| Where | Keys | Action |
|---|---|---|
| Player | `Space` | Play / pause |
| Player | `Ctrl + ← / →` | Previous / next song |
| Player | `Ctrl + F` | Search |
| Player | `Alt + ← / →`, mouse back/forward | Navigate back / forward |
| DJ mode | `Z` / `X` | Play / cue deck A |
| DJ mode | `M` / `N` | Play / cue deck B |

## Building from source

You need [Node.js](https://nodejs.org) 20+ and [Rust](https://rustup.rs), plus the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system (on Windows: the Visual Studio C++ Build Tools).

```bash
npm install
npm run tauri dev      # run the app with hot reload
npm run tauri build    # build an installer in src-tauri/target/release/bundle
```

### Demo mode

`npm run dev` and opening <http://localhost:1420> in a normal browser runs the interface with a made-up library and synthetic beats, with no Tauri needed. It's handy for working on the UI. A few URL parameters set up the screen: `?theme=neon&lang=en&route=dj&decks=1&guide=0`.

## How it's built

| Part | Tech |
|---|---|
| App shell | [Tauri 2](https://tauri.app) (Rust) |
| Library | SQLite ([rusqlite](https://github.com/rusqlite/rusqlite)), tags and covers with [lofty](https://github.com/Serial-ATA/lofty-rs) |
| Interface | [Svelte 5](https://svelte.dev) + TypeScript + Vite |
| Audio | Web Audio API: EQ, DJ decks, effects and the mixer |
| BPM detection | Onset envelope + autocorrelation + beat-grid fitting, in a Web Worker |

```
src/                  interface (Svelte)
  lib/dj/             DJ mode: engine, analysis worker, decks, mixer
  lib/i18n.svelte.ts  translations
  lib/themes.svelte.ts themes
src-tauri/src/        backend (Rust): library scan, database, commands
```

## Contributing

Issues and pull requests are welcome.

- **New language:** copy the `en` block in [`src/lib/i18n.svelte.ts`](src/lib/i18n.svelte.ts), translate it and add it to `LANGS`.
- **New theme:** add an entry to `THEMES` in [`src/lib/themes.svelte.ts`](src/lib/themes.svelte.ts) and its name to the translations.
- Run `npm run check` before opening a pull request.

## License

[MIT](LICENSE) © 2026 JavierDvlpr
