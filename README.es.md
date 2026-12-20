<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="96" alt="Ícono de Tundra" />
</p>

<h1 align="center">Tundra</h1>

<p align="center">
  Un reproductor de música local y limpio para tus propios archivos, con ecualizador, 19 temas y modo DJ de dos decks.<br/>
  Sin cuentas, sin streaming, sin rastreo. Tu música se queda en tu computador.
</p>

<p align="center">
  <a href="README.md">English</a> · <b>Español</b>
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="Pantalla de inicio de Tundra" />
</p>

## Personaliza Tundra

Prueba [Noche polar](docs/examples/Noche-polar.json) en Apariencia o instala la lista [Pulso polar](docs/examples/Pulso-polar.json) en Ajustes → Biblioteca. Consulta la [guía de archivos comunitarios y karaoke](docs/COMMUNITY.md) para crear tus propias reglas.

- Inicio recomienda canciones a partir del historial, favoritas y datos locales.
- El análisis opcional calcula el tempo, la tonalidad y una estimación de energía. Omite pistas de más de 20 minutos.
- En Ahora suena puedes elegir Aurora, Espectro u Órbita. En Modo DJ, Curvas permite ajustar el cruce y el intercambio de graves.
- En Fiesta, los invitados pueden votar por las próximas 30 entradas de la cola, una vez por entrada y dirección IP. Karaoke resalta las palabras del archivo LRC o estima sus tiempos.

## Funciones

**Biblioteca**
- Lee una carpeta con archivos MP3, FLAC, M4A/AAC, OGG, OPUS y WAV, con sus etiquetas y carátulas
- Explora por canciones, álbumes y artistas, con búsqueda instantánea que ignora las tildes
- Solo vuelve a leer los archivos nuevos o modificados, así que abre rápido aunque tengas mucha música
- Vigila la carpeta: las canciones que agregas, cambias o borras aparecen solas
- Edita la información (título, artista, álbum, año, género…) de una canción o de un álbum entero; los cambios se guardan en los archivos
- Busca carátulas que falten en MusicBrainz / Cover Art Archive, o elige una imagen de tu PC
- **Me gusta ♥** en cada canción, con su lista "Tus me gusta"
- Importa playlists de Spotify (CSV de Exportify o el JSON de tus datos de Spotify) y archivos M3U: Tundra encuentra cuáles de esas canciones tienes
- Exporta cualquier playlist como M3U
- Encuentra canciones duplicadas (mismo título, artista y duración) y te dice cuál copia conviene conservar
- Listas automáticas que se arman solas: tus me gusta, más escuchadas, escuchadas hace poco, agregadas este mes, favoritas olvidadas, nunca escuchadas, con energía y tranquilas

**Reproducción**
- Cola con *reproducir a continuación* y *agregar a la cola*, aleatorio y repetir (todo / una)
- Playlists que creas, renombras y llenas desde el menú del clic derecho
- Ecualizador de 3 bandas (bajos, medios, agudos) con presets
- Teclas multimedia y panel "reproduciendo ahora" de Windows, con la carátula
- Recuerda la cola, la canción y el segundo en que ibas
- Fundido entre canciones (0–12 s) o reproducción sin pausas
- Igualar volumen: usa ReplayGain si la canción lo trae, o mide el volumen la primera vez que suena
- **Sigue sonando**: cuando se acaba la cola, sigue con canciones parecidas (artista, género, época, BPM y tonalidad)
- Letras sincronizadas tipo karaoke: desde archivos `.lrc`, la etiqueta de la canción o [LRCLIB](https://lrclib.net)
- Corrige letras desfasadas con −/+, pega una letra que falte, o sincronízala tú tocando cada línea mientras suena
- Pantalla **Ahora suena** a pantalla completa, con fondo de colores de la carátula y visualizador
- Mini reproductor siempre visible encima de las demás ventanas
- Ícono en la bandeja de Windows: cierras la ventana y la música sigue
- Temporizador para dormir: 15–90 minutos, al terminar la canción o al terminar el álbum, con fundido

**Modo DJ**
- Dos decks con forma de onda a colores por bandas (graves, medios y agudos)
- Detección automática de BPM y grilla de beats, **SYNC** para igualar tempo y fase
- CUE, 4 hot cues, loops por beats (1–16), pitch (±8 / ±16 / ±50 %) y nudge
- Mezclador con trim, EQ de 3 bandas con kill, filtro, eco sincronizado, faders, vúmetros y crossfader
- Detección de tonalidad en notación Camelot, con las canciones que combinan resaltadas en la lista
- Keylock: cambia el tempo sin cambiar el tono
- Pre-escucha por audífonos (PFL) en una segunda salida de audio, con mezcla cue/master
- **Auto-DJ** elige pistas de la biblioteca, Favoritas o una playlist por tempo y tonalidad. Ofrece mezcla adaptativa, al ritmo, fundido suave y corte rápido.
- Al sincronizar, limita el cambio de velocidad al ±4 %, activa la corrección de tono y vuelve gradualmente al tempo original tras la mezcla. Si la diferencia es mayor o falta la corrección de tono, usa un fundido a velocidad natural.
- Graba tu mezcla en un archivo WAV
- Controladoras MIDI con *MIDI learn*: tocas "Asignar" y mueves una perilla
- Guía paso a paso integrada para quien nunca ha mezclado

**Estadísticas y extras**
- Tu propio "Wrapped": minutos escuchados, canciones, artistas y álbumes favoritos, rachas y horas de escucha, con una imagen para compartir
- Controla Tundra desde el navegador del celular en el mismo Wi-Fi (escaneas un QR, sin instalar nada)
- **Modo fiesta**: tus amigos escanean otro QR y agregan canciones a la cola desde su celular (sin poder pausar ni saltar)
- Scrobbling a Last.fm, con cola para cuando no hay internet (con tu propia clave de API de Last.fm)
- Actualizaciones desde GitHub Releases con un clic
- Discord Rich Presence: muestra lo que escuchas (con tu propio Application ID de Discord)

**Apariencia**
- 19 temas en Apariencia, con filtros claros y oscuros, modo automático, filas compactas y esquinas ajustables
- Opción para que el color de acento salga de la carátula que suena
- Interfaz en español e inglés

<p align="center">
  <img src="docs/screenshots/dj-hielo.png" alt="Modo DJ con pads de efectos y sampler, tema Hielo" />
</p>

<table>
  <tr>
    <td><img src="docs/screenshots/stats.png" alt="Estadísticas de escucha, tema Verde" /></td>
    <td><img src="docs/screenshots/nowplaying.png" alt="Ahora suena con el vinilo y el brazo del tocadiscos" /></td>
  </tr>
</table>

## Descarga

Baja el instalador para tu sistema desde la página de [Releases](../../releases).

> **Windows:** el instalador todavía no está firmado, así que SmartScreen puede advertirte. Toca *Más información → Ejecutar de todas formas*.
> **macOS / Linux:** las versiones se generan automáticamente, pero se han probado menos que la de Windows. Si encuentras un error, repórtalo.

## Atajos de teclado

| Dónde | Teclas | Acción |
|---|---|---|
| Reproductor | `Espacio` | Reproducir / pausar |
| Reproductor | `Ctrl + ← / →` | Canción anterior / siguiente |
| Reproductor | `Ctrl + F` | Buscar |
| Reproductor | `Ctrl + L` | Letra |
| Reproductor | `F` | Pantalla Ahora suena (`F` otra vez: pantalla completa, `Esc`: salir) |
| Letra, al sincronizar | `Espacio` / `Retroceso` | Marcar la línea / deshacer |
| Reproductor | `Ctrl + M` / `Esc` | Mini reproductor / volver a la ventana completa |
| Reproductor | `Alt + ← / →`, botones laterales del mouse | Atrás / adelante |
| Modo DJ | `Z` / `X` | Play / cue del deck A |
| Modo DJ | `M` / `N` | Play / cue del deck B |

## Compilar desde el código

Necesitas [Node.js](https://nodejs.org) 20+ y [Rust](https://rustup.rs), además de los [requisitos de Tauri](https://tauri.app/start/prerequisites/) para tu sistema (en Windows: las Build Tools de C++ de Visual Studio).

```bash
npm install
npm run tauri dev      # abre la app con recarga en vivo
npm run tauri build    # crea el instalador en src-tauri/target/release/bundle
```

### Modo demo

Con `npm run dev` y abriendo <http://localhost:1420> en un navegador normal, la interfaz corre con una biblioteca inventada y beats sintéticos, sin Tauri. Sirve para trabajar en el diseño. Algunos parámetros de URL preparan la pantalla: `?theme=neon&lang=es&route=dj&decks=1&guide=0`.

## Contribuir

Los issues y pull requests son bienvenidos.

- **Nuevo idioma:** copia el bloque `en` de [`src/lib/i18n.svelte.ts`](src/lib/i18n.svelte.ts), tradúcelo y agrégalo a `LANGS`.
- **Nuevo tema:** agrega una entrada a `THEMES` en [`src/lib/themes.svelte.ts`](src/lib/themes.svelte.ts) y su nombre en las traducciones.
- Corre `npm run check` antes de abrir un pull request.

## Licencia

[MIT](LICENSE) © 2026 JavierDvlpr

Íconos de géneros: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) de Microsoft, [MIT](public/genres/LICENSE).
