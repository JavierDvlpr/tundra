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

<svelte:window onpointerdown={(e) => { if (m && el && !el.contains(e.target as Node)) menu.close(); }} onkeydown={(e) => e.key === "Escape" && menu.close()} onblur={() => menu.close()} />

{#if m}
  <div class="menu" bind:this={el} style:left="{pos.x}px" style:top="{pos.y}px">
    <button onclick={act(() => player.playNext(m.tracks))}>{t("menu.playNext")}</button>
    <button onclick={act(() => player.addToQueue(m.tracks))}>{t("menu.addQueue")}</button>
    <div class="sep"></div>
    <div class="has-sub" role="menuitem" tabindex="-1" onmouseenter={() => (sub = true)} onmouseleave={() => (sub = false)}>
      <button>{t("menu.addPlaylist")} <Icon name="right" size={14} /></button>
      {#if sub}
        <div class="menu sub">
          <button onclick={act(addToNew)}><Icon name="plus" size={14} /> {t("menu.newPlaylist")}</button>
          {#if library.playlists.length}<div class="sep"></div>{/if}
          {#each library.playlists as p (p.id)}
            <button onclick={act(() => addTo(p.id, p.name))}>{p.name}</button>
          {/each}
        </div>
      {/if}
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
  .has-sub {
    position: relative;
  }
  .sub {
    position: absolute;
    left: calc(100% - 4px);
    top: -5px;
  }
</style>
