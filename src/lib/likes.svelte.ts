import { api } from "./api";
import { player } from "./player.svelte";
import { t } from "./i18n.svelte";

/** Canciones marcadas con "Me gusta". El orden es del más reciente al más viejo. */
class Likes {
  ids = $state.raw<number[]>([]);
  set = $derived(new Set(this.ids));

  async load() {
    try {
      this.ids = await api.likes();
    } catch {
      /* sin base de datos todavía */
    }
  }

  has(id: number) {
    return this.set.has(id);
  }

  toggle(id: number) {
    const liked = !this.has(id);
    this.ids = liked ? [id, ...this.ids] : this.ids.filter((x) => x !== id);
    api.setLike(id, liked).catch(() => {});
    player.flash(liked ? t("likes.added") : t("likes.removed"));
  }
}

export const likes = new Likes();
