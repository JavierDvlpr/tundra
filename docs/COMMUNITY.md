# Tundra · Community files

## Themes

Open Appearance → Theme studio → Import JSON and select [Noche polar](examples/Noche-polar.json). A file replaces the current custom slot. Export a copy first to keep the previous palette.

Use the color wells to adjust the palette and Export JSON to share it. Changing the theme manually disables scheduling. Schedule times and sidebar settings stay on your computer. Theme files contain only the palette, name, light or dark mode, corner radius, compact rows, glass and immersive preferences.

The file format is `tundra-theme-1`. Use six-digit hex colors with a leading #, three waveform colors, a name of up to 48 characters, and an integer radius between 0 and 20. The maximum file size is 32 KiB.

## Playlist extensions

In Settings → Library → Local playlist extensions, install [Pulso polar](examples/Pulso-polar.json). Open Home to play the results. The example filters tracks from 115 through 135 BPM and ranks them by measured energy. Run local analysis in Library to populate missing data.

Rules run against your own library. No audio, scripts or network requests are included in the file. Each extension is a JSON object of at most 8 KiB. A title must be unique among installed extensions.

| Field | Value |
| --- | --- |
| format | Required. `tundra-list-1` |
| title | Required. 1–48 characters |
| sort | Required. `energy`, `bpm` or `recent` (most recently added) |
| minBpm, maxBpm | Optional inclusive limits, 0–400 |
| minEnergy | Optional inclusive limit, 0–100 |
| genre | Optional exact case-insensitive match, up to 64 characters |
| favorites | Optional. Set to true to require a like |

Missing measurements fail explicit limits. Remove a rule in Settings without changing the original songs or playlists.

## Karaoke

Start a track and open Lyrics → Karaoke. Enhanced LRC uses [mm:ss.xx] for the line and <mm:ss.xx> for each word. With line-only timestamps Tundra estimates the word boundaries. Time words lets you tap Space at the start of each word, undo with Backspace and review the generated LRC before saving.

## Para compartir en español

En Apariencia → Estudio de temas puedes importar [Noche polar](examples/Noche-polar.json). La importación reemplaza el tema personalizado. Exporta el actual antes si quieres conservarlo. Al elegir un tema manualmente se desactiva el horario.

En Ajustes → Biblioteca → Extensiones de listas locales, importa [Pulso polar](examples/Pulso-polar.json). La lista aparece en Inicio. Busca canciones de 115 a 135 BPM y las ordena por energía. Usa Analizar pendientes si faltan mediciones. Puedes retirar la regla sin borrar canciones.

En Letras → Marcar palabras, pulsa Espacio al comenzar cada palabra. Retroceso deshace la última marca. Revisa el resultado antes de guardar. Karaoke usa los tiempos del archivo cuando los hay y señala las estimaciones para letras con marcas por línea.

