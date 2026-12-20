<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="96" alt="Tundra icon" />
</p>

<h1 align="center">Tundra</h1>

<p align="center">
  A clean, local music player for your own files, with an equalizer, 19 themes and a two-deck DJ mode.<br/>
  No accounts, no streaming, no tracking. Your music stays on your computer.
</p>

<p align="center">
  <b>English</b> · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="Tundra home screen" />
</p>

## Customize Tundra

Try [Noche polar](docs/examples/Noche-polar.json) in Appearance or install [Pulso polar](docs/examples/Pulso-polar.json) in Settings → Library. See [community files and karaoke](docs/COMMUNITY.md) to write your own playlist rules.

- Home recommends local tracks based on history, favorites and audio data.
- Optional library analysis estimates tempo, musical key and energy. Tracks longer than 20 minutes are skipped.
- Choose Aurora, Spectrum or Orbit in Now Playing. Open Curves in DJ mode to adjust the crossover and bass swap.
- In Party mode guests can vote on the next 30 queue entries, once per entry and IP address. Karaoke highlights timed LRC words or estimates timing from lines.

## Features

**Library**
- Scans a folder of MP3, FLAC, M4A/AAC, OGG, OPUS and WAV files and reads their tags and cover art
- Browse by songs, albums and artists, with instant search that ignores accents
- Only new or changed files are re-read, so opening the app is fast even with big libraries
- Watches the folder: songs you add, change or delete show up on their own
- Edit tags (title, artist, album, year, genre…) for one song or a whole album; changes are written into the files
- Find missing cover art on MusicBrainz / Cover Art Archive, or pick an image from your PC
- **Like ♥** any song, with a "Liked songs" list
- Import Spotify playlists (Exportify CSV or the JSON from your Spotify data download) and M3U files: Tundra finds which of those songs you have
- Export any playlist as M3U
- Find duplicate songs (same title, artist and length) and see which copy is worth keeping
- Smart lists that build themselves: liked songs, most played, recently played, added this month, forgotten favorites, never played, high energy and chill

**Playback**
- Queue with *play next* and *add to queue*, shuffle and repeat (all / one)
- Playlists you create, rename and fill from the right-click menu
- 3-band equalizer (bass, mid, treble) with presets
- Media keys and the Windows "now playing" panel, with cover art
- Remembers your queue, song and position between sessions
- Crossfade (0–12 s) or gapless playback between songs
- Volume normalization: uses ReplayGain tags, or measures loudness itself the first time a song plays
- Synced lyrics in a karaoke-style view: from `.lrc` files, embedded tags or [LRCLIB](https://lrclib.net)
- Fix out-of-sync lyrics with −/+, paste missing lyrics, or sync them yourself by tapping each line as it plays
- **Keep playing**: when the queue ends, continues with similar songs (artist, genre, era, BPM and key)
- Full-screen **Now playing** view with a cover-colored backdrop and a visualizer
- Mini player that stays on top of other windows
- System tray icon: close the window and the music keeps going
- Sleep timer: 15–90 minutes, end of song or end of album, with a fade-out

**DJ mode**
- Two decks with colored 3-band waveforms (lows, mids and highs)
- Automatic BPM and beat-grid detection, **SYNC** to match tempo and phase
- CUE, 4 hot cues, beat loops (1–16), pitch (±8 / ±16 / ±50 %) and nudge
- Mixer with trim, 3-band EQ with kill switches, filter, beat-synced echo, channel faders, level meters and a crossfader
- Key detection in Camelot notation, with matching keys highlighted in the track list
- Keylock: change tempo without changing pitch
- Headphone cue (PFL) on a second audio output, with a cue/mix blend
- **Auto-DJ** selects tracks by tempo and key from your library, favorites or a playlist. Choose Adaptive, Beat mix, Smooth fade or Quick cut.
- Beat matching limits speed changes to ±4%, enables pitch correction and gradually returns to the original tempo after the mix. Larger differences or unavailable pitch correction trigger a fade at native speed.
- Record your mix to a WAV file
- MIDI controllers with *MIDI learn*: press "Assign" and move a knob
- A built-in step-by-step guide for first-time DJs

**Stats and extras**
- Your own "Wrapped": minutes listened, top songs, artists and albums, streaks and listening hours, with a shareable image
- Control Tundra from your phone's browser on the same Wi-Fi (scan a QR code, nothing to install)
- **Party mode**: friends scan a second QR code and add songs to the queue from their phones (no pausing or skipping)
- Last.fm scrobbling, queued while offline (bring your own Last.fm API key)
- One-click updates from GitHub Releases
- Discord Rich Presence: show what you're listening to (bring your own Discord application ID)

**Look and feel**
- Appearance offers 19 themes, light and dark filters, automatic mode, compact rows and adjustable corner rounding
- Optional accent color taken from the cover that's playing
- English and Spanish interface

<p align="center">
  <img src="docs/screenshots/dj.png" alt="DJ mode: Auto-DJ mixing two decks, with the next songs and why they were picked" />
</p>

<table>
  <tr>
    <td><img src="docs/screenshots/album.png" alt="Album view, Sunset theme" /></td>
    <td><img src="docs/screenshots/playlist.png" alt="Playlist with the queue open, Purple theme" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/stats.png" alt="Listening stats, Green theme" /></td>
    <td><img src="docs/screenshots/nowplaying.png" alt="Now Playing with the vinyl cover and tonearm" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/themes-black.png" alt="Artist view, Black theme" /></td>
    <td><img src="docs/screenshots/dj-hielo.png" alt="DJ mode with FX and sampler pads, Ice theme" /></td>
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
| Player | `Ctrl + L` | Lyrics |
| Player | `F` | Now playing view (`F` again: full screen, `Esc`: close) |
| Lyrics, while syncing | `Space` / `Backspace` | Mark the line / undo |
| Player | `Ctrl + M` / `Esc` | Mini player / back to full window |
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

Genre icons: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft, [MIT](public/genres/LICENSE).
