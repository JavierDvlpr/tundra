# Brief de iconografía: Tundra

Contexto para rediseñar los íconos de Tundra. Léelo entero antes de dibujar.

## Qué es Tundra

Reproductor de música local para escritorio, estilo Spotify pero con tus propios archivos. Es de código abierto y está hecho con Tauri 2 (Rust) + Svelte 5.
Tiene biblioteca, playlists, letras sincronizadas, estadísticas tipo "Wrapped", modo DJ con dos decks, modo fiesta (los invitados agregan canciones desde su celular) y control remoto desde el celular.

**Personalidad:** fría, mínima, precisa, como un aparato de audio bien hecho. El nombre viene de la tundra: hielo, aire limpio, silencio. Nada caricaturesco ni recargado.

Tiene 11 temas: Hielo, Hielo noche, Black, White, Morado, Lavanda, Azul, Verde, Atardecer, Neón y Rosa. Por eso **los íconos no llevan color propio**: heredan el color del texto (`currentColor`).

## Formato técnico (obligatorio)

Todos los íconos viven en un solo archivo, `src/lib/Icon.svelte`, como un objeto `ICONS` del tipo `nombre → contenido SVG interno`. Solo se escribe lo que va dentro del `<svg>`; el componente pone el resto:

```svelte
<svg width={size} height={size} viewBox="0 0 24 24" fill="none"
     stroke="currentColor" stroke-width={stroke}
     stroke-linecap="round" stroke-linejoin="round">{@html ICONS[name]}</svg>
```

- **Lienzo:** 24×24, con zona segura de unos 2 px de margen.
- **Trazo:** por defecto 1.8 (algunos lugares usan 1.4 o 1.9). Esquinas y puntas redondeadas.
- **Relleno:** solo cuando hace falta, con `fill="currentColor"` en el elemento (play/pausa/siguiente ya son rellenos, igual que el corazón activo).
- **Tamaños reales:** de 11 a 30 px, casi siempre 15–20 px. Tienen que leerse a 14 px.
- **Colores:** nada de colores fijos, degradados, sombras ni filtros.
- **Entrega:** el mismo objeto `ICONS` con **las mismas claves**. El código usa esos nombres; si cambias uno, se rompe. Para agregar íconos nuevos, usa claves nuevas.

## Lista de íconos y dónde se usan

| Clave | Uso |
|---|---|
| `logo` | Logo de la app (barra lateral, mini reproductor). Una nota musical |
| `home` | Menú: Inicio |
| `songs` | Menú: Canciones |
| `album` | Menú: Álbumes |
| `artist` | Menú: Artistas |
| `heart` | Menú: Favoritas, y botón de favorita en cada canción. Vacío = no es favorita; relleno = sí lo es |
| `stats` | Menú: Estadísticas |
| `dj` | Menú: Modo DJ (dos platos/decks) |
| `party` | Menú: Modo fiesta |
| `search` | Buscador |
| `plus` | Nueva playlist |
| `import` / `exportf` | Importar playlists (Spotify/M3U) / exportar playlist a M3U |
| `play` `pause` `next` `prev` | Controles de reproducción (rellenos) |
| `shuffle` `repeat` `repeat-one` | Aleatorio, repetir todo, repetir una |
| `volume` `volume-low` `mute` | Volumen |
| `queue` | Panel de la cola |
| `lyrics` | Letra de la canción |
| `sliders` | Ecualizador |
| `mini` | Mini reproductor (ventanita) |
| `expand` | Abrir "Ahora suena" a pantalla completa |
| `moon` | Temporizador para dormir |
| `clock` | Duración en listas; también "sincronizar letra tocando" |
| `left` `right` | Atrás/adelante; flecha de sección plegable |
| `x` | Cerrar |
| `refresh` | Volver a escanear / recargar |
| `folder` | Carpeta de música, mostrar archivo en carpeta |
| `trash` | Borrar playlist |
| `edit` | Editar información o letra |
| `image` | Cambiar carátula |
| `copy` | Duplicados, pegar letra |
| `sparkle` | Listas automáticas, "Sigue sonando", Auto-DJ |
| `record` `stop` | Grabar la mezcla en el modo DJ |
| `headphones` | Pre-escucha por audífonos (DJ) |
| `midi` | Controladora MIDI |
| `key` | Tonalidad musical (DJ) |
| `loop` | Loops (DJ) |
| `flame` | Racha de días (Estadísticas) |
| `share` | Compartir imagen de estadísticas |
| `phone` | Control desde el celular / canción agregada por un invitado |
| `palette` | Selector de temas |
| `settings` | Ajustes |
| `note` | Ícono de respaldo cuando no hay carátula; bandeja de Windows |
| `list` | Playlists M3U |

## Otros lugares con íconos (opcional, después)

- `src/lib/smart.ts`: portadas SVG de las listas automáticas (degradado + destellos; Favoritas lleva un corazón).
- `src-tauri/src/remote.html`: la página del celular tiene sus propios SVG inline (anterior, play/pausa, siguiente, volumen).
- `src-tauri/icons/`: ícono de la app (nota musical) para Windows/macOS/Linux, en varios tamaños PNG + `.ico` + `.icns`.

## Lo que se busca

- **Una sola familia:** mismo grosor, mismos radios, misma "voz". Hoy son una mezcla parecida a Lucide; la idea es que se sientan propios de Tundra.
- **Formas geométricas limpias** con un guiño frío: ángulos tipo cristal o escarcha usados con moderación, nunca en todos los íconos.
- **Legibles a 16 px** en tema claro y oscuro.
- **Los del modo DJ** (`dj`, `headphones`, `midi`, `key`, `loop`, `record`) pueden ser un poco más "técnicos", como serigrafía de un equipo de audio.
- **Evitar:** emojis, detalles que desaparecen a 16 px, trazos de distinto grosor dentro del mismo ícono y logos de marcas (Spotify, Discord, Last.fm).

## Cómo probarlos

Desde la carpeta del proyecto:

```
npm install
npm run dev
```

Abre `http://localhost:1420/?lang=es&theme=black&play=1`. Sin Tauri, la app arranca en modo demo con datos de ejemplo.

Otras pantallas útiles:
- `&route=party`, `&route=settings`, `&route=stats`
- `&route=dj&decks=1`, `&np=1` (Ahora suena), `&lyrics=1`
- Para revisar en claro: `&theme=white`
