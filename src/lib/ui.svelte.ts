import type { Track } from "./api";

/** Estado de pantallas y ventanas que no son rutas: letras, mini reproductor, editores. */
class Ui {
  lyrics = $state(false);
  floating = $state(false);
  mini = $state(false);
  /** Pantalla completa "Ahora suena". */
  nowPlaying = $state(false);
  /** Ventana para importar playlists. */
  importing = $state(false);
  /** Canciones en el editor de información (una o un álbum entero). */
  editing = $state.raw<Track[] | null>(null);
  /** Canciones a las que se les está buscando carátula. */
  coverFor = $state.raw<Track[] | null>(null);
}

export const ui = new Ui();
