<script lang="ts">
  import { ui } from "./ui.svelte";
  import { likes } from "./likes.svelte";
  import { t } from "./i18n.svelte";
  import { api } from "./api";
  import { albumKey, library } from "./library.svelte";
  import { player } from "./player.svelte";
  import { menu, nav } from "./nav.svelte";
  import Icon from "./Icon.svelte";

  let sub = $state(false);
  let subEl = $state<HTMLDivElement>();
  let subPos = $state({ x: 0, y: 0 });
  let subTimer = 0;
  /** El submenú va fuera del menú principal (que tiene scroll) para que no quede recortado. */
  function openSub(e: MouseEvent) {
    clearTimeout(subTimer);
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const w = 230;
    const right = r.right + w + 8 <= window.innerWidth;
    subPos = { x: right ? r.right - 2 : r.left - w + 2, y: r.top - 5 };
    sub = true;
  }
  function closeSubSoon() {
    clearTimeout(subTimer);
    subTimer = window.setTimeout(() => (sub = false), 180);
  }
  $effect(() => {
    if (!sub || !subEl) return;
    const r = subEl.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 8) subPos = { ...subPos, y: Math.max(8, window.innerHeight - r.height - 8) };
  });
  let el = $state<HTMLDivElement>();
  let pos = $state({ x: 0, y: 0 });

  const m = $derived(menu.state);
  const one = $derived(m && m.tracks.length === 1 ? m.tracks[0] : null);

  $effect(() => {
    if (!m || !el) return;
    sub = false;
    const r = el.getBoundingClientRect();
    pos = {
      x: Math.min(m.x, window.innerWidth - r.width - 8),
      y: Math.min(m.y, window.innerHeight - r.height - 8),
    };
  });

  function act(fn: () => void | Promise<void>) {
    return async () => {
      await fn();
      menu.close();
    };
  }

  async function addTo(id: number, name: string) {
    await api.addToPlaylist(id, m!.tracks.map((t) => t.id));
    await library.loadPlaylists();
    player.flash(t("menu.addedTo", { name }));
  }

  async function addToNew() {
    const id = await api.createPlaylist(t("playlist.defaultName", { n: library.playlists.length + 1 }));
    await api.addToPlaylist(id, m!.tracks.map((t) => t.id));
    await library.loadPlaylists();
    nav.go({ name: "playlist", id });
  }

  async function removeFromPlaylist() {
    const p = m!.playlist!;
    await api.removeFromPlaylist(p.id, p.index);
    await library.loadPlaylists();
    window.dispatchEvent(new CustomEvent("playlist-changed", { detail: p.id }));
  }
</script>

<svelte:window onpointerdown={(e) => { if (m && el && !el.contains(e.target as Node) && !subEl?.contains(e.target as Node)) menu.close(); }} onkeydown={(e) => e.key === "Escape" && menu.close()} onblur={() => menu.close()} />

{#if m}
  <div class="menu" bind:this={el} style:left="{pos.x}px" style:top="{pos.y}px">
    <button onclick={act(() => player.playNext(m.tracks))}>{t("menu.playNext")}</button>
    <button onclick={act(() => player.addToQueue(m.tracks))}>{t("menu.addQueue")}</button>
    <div class="sep"></div>
    <div class="has-sub" class:open={sub} role="menuitem" tabindex="-1" onmouseenter={openSub} onmouseleave={closeSubSoon}>
      <button onclick={openSub}>{t("menu.addPlaylist")} <Icon name="right" size={14} /></button>
    </div>
    {#if m.playlist}
      <button onclick={act(removeFromPlaylist)}>{t("menu.removePlaylist")}</button>
    {/if}
    {#if one}
      <div class="sep"></div>
      <button onclick={act(() => nav.go({ name: "artist", artist: one.albumArtist }))}>{t("menu.goArtist")}</button>
      <button onclick={act(() => nav.go({ name: "album", key: albumKey(one) }))}>{t("menu.goAlbum")}</button>
    {/if}
    <div class="sep"></div>
    {#if one}
      <button onclick={act(() => likes.toggle(one.id))}>{likes.has(one.id) ? t("likes.remove") : t("likes.add")}</button>
    {/if}
    <button onclick={act(() => { ui.editing = m.tracks; })}>{m.tracks.length === 1 ? t("menu.editInfo") : t("menu.editInfoN", { n: m.tracks.length })}</button>
    <button onclick={act(() => { ui.coverFor = m.tracks; })}>{t("menu.changeCover")}</button>
  </div>
  {#if sub}
    <div class="menu sub" bind:this={subEl} role="menu" tabindex="-1" style:left="{subPos.x}px" style:top="{subPos.y}px" onmouseenter={() => clearTimeout(subTimer)} onmouseleave={closeSubSoon}>
      <button onclick={act(addToNew)}><Icon name="plus" size={14} /> {t("menu.newPlaylist")}</button>
      {#if library.playlists.length}<div class="sep"></div>{/if}
      {#each library.playlists as p (p.id)}
        <button onclick={act(() => addTo(p.id, p.name))}>{p.name}</button>
      {/each}
    </div>
  {/if}
{/if}

<style>
  .menu {
    position: fixed;
    z-index: 100;
    min-width: 220px;
    max-height: 70vh;
    overflow-y: auto;
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 8px;
    box-shadow: var(--shadow);
    padding: 4px;
  }
  .menu button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    text-align: left;
    padding: 9px 12px;
    border-radius: 4px;
    font-size: 13.5px;
    white-space: nowrap;
  }
  .sub button {
    justify-content: flex-start;
  }
  .menu button:hover {
    background: var(--hover);
  }
  .sep {
    height: 1px;
    background: var(--line);
    margin: 4px 0;
  }
  .has-sub.open > button {
    background: var(--hover);
  }
  .sub {
    z-index: 101;
    width: 230px;
    min-width: 0;
  }
</style>
