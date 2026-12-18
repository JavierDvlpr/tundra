<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="96" alt="Ícono de Tundra" />
</p>

<h1 align="center">Tundra</h1>

<p align="center">
  Un reproductor de música local y limpio para tus propios archivos, con ecualizador, 11 temas y modo DJ de dos decks.<br/>
  Sin cuentas, sin streaming, sin rastreo. Tu música se queda en tu computador.
</p>

<p align="center">
  <a href="README.md">English</a> · <b>Español</b>
</p>

<p align="center">
  <img src="docs/screenshots/home-es.png" alt="Pantalla de inicio de Tundra" />
</p>

## Funciones

**Biblioteca**
- Lee una carpeta con archivos MP3, FLAC, M4A/AAC, OGG, OPUS y WAV, con sus etiquetas y carátulas
- Explora por canciones, álbumes y artistas, con búsqueda instantánea que ignora las tildes
- Solo vuelve a leer los archivos nuevos o modificados, así que abre rápido aunque tengas mucha música

**Reproducción**
- Cola con *reproducir a continuación* y *agregar a la cola*, aleatorio y repetir (todo / una)
- Playlists que creas, renombras y llenas desde el menú del clic derecho
- Ecualizador de 3 bandas (bajos, medios, agudos) con presets
- Teclas multimedia y panel "reproduciendo ahora" de Windows, con la carátula
- Recuerda la cola, la canción y el segundo en que ibas

**Modo DJ**
- Dos decks con forma de onda a colores por bandas (graves, medios y agudos)
- Detección automática de BPM y grilla de beats, **SYNC** para igualar tempo y fase
- CUE, 4 hot cues, loops por beats (1–16), pitch (±8 / ±16 / ±50 %) y nudge
- Mezclador con trim, EQ de 3 bandas con kill, filtro, eco sincronizado, faders, vúmetros y crossfader
- Guía paso a paso integrada para quien nunca ha mezclado

**Apariencia**
- 11 temas más *Automático*: Hielo, Hielo noche, Black, White, Morado, Lavanda, Azul, Verde, Atardecer, Neón y Rosa
- Interfaz en español e inglés

<p align="center">
  <img src="docs/screenshots/dj-hielo.png" alt="Modo DJ con dos decks y el mezclador" />
</p>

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
