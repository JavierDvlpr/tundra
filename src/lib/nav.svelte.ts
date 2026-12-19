import type { Track } from "./api";

export type Route =
  | { name: "home" }
  | { name: "songs" }
  | { name: "albums" }
  | { name: "album"; key: string }
  | { name: "artists" }
  | { name:"genres"; genre?:string }
  | { name: "artist"; artist: string }
  | { name: "playlist"; id: number }
  | { name: "dj" }
  | { name: "stats" }
  | { name: "appearance" }
  | { name: "studio" }
  | { name: "settings" }
  | { name: "dupes" }
  | { name: "party" }
  | { name: "smart"; id: string };

class Nav {
  route = $state<Route>({ name: "home" });
  query = $state("");
  private back: Route[] = [];
  private fwd: Route[] = [];
  canBack = $state(false);
  canFwd = $state(false);

  go(r: Route) {
    this.query = "";
    if (JSON.stringify(r) === JSON.stringify(this.route)) return;
    this.back.push(this.route);
    this.fwd = [];
    this.route = r;
    this.sync();
  }

  goBack() {
    const r = this.back.pop();
    if (!r) return;
    this.fwd.push(this.route);
    this.route = r;
    this.sync();
  }

  goForward() {
    const r = this.fwd.pop();
    if (!r) return;
    this.back.push(this.route);
    this.route = r;
    this.sync();
  }

  private sync() {
    this.canBack = this.back.length > 0;
    this.canFwd = this.fwd.length > 0;
    document.querySelector(".main-scroll")?.scrollTo(0, 0);
  }
}

export const nav = new Nav();

/** Menú contextual (clic derecho) sobre canciones. */
export interface MenuState {
  x: number;
  y: number;
  tracks: Track[];
  playlist?: { id: number; index: number };
}

class Menu {
  state = $state<MenuState | null>(null);
  open(e: MouseEvent, tracks: Track[], playlist?: { id: number; index: number }) {
    e.preventDefault();
    this.state = { x: e.clientX, y: e.clientY, tracks, playlist };
  }
  close() {
    this.state = null;
  }
}

export const menu = new Menu();
