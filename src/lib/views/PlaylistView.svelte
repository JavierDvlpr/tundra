<script lang="ts">
  import { t } from "../i18n.svelte";
  import { api, type Track } from "../api";
  import { library } from "../library.svelte";
  import { nav } from "../nav.svelte";
  import DetailHeader from "../DetailHeader.svelte";
  import Icon from "../Icon.svelte";
  import TrackList from "../TrackList.svelte";
  import { save } from "@tauri-apps/plugin-dialog";
  import { toM3U } from "../importers";
  import { player } from "../player.svelte";
  import { DEMO } from "../demo";

  async function exportM3U() {
    if (!playlist || DEMO) return;
    const safe = playlist.name.replace(/[<>:"/\\|?*]+/g, "_");
    const path = await save({ defaultPath: `${safe}.m3u8`, filters: [{ name: "M3U", extensions: ["m3u8", "m3u"] }] });
    if (!path) return;
    await api.saveFile(path, new TextEncoder().encode(toM3U(playlist.name, tracks)));
    player.flash(t("playlist.exported"));
  }

  let { id }: { id: number } = $props();
  let ids = $state<number[]>([]);
  let editing = $state(false);
  let draft = $state("");
  let confirmDelete = $state(false);

  const playlist = $derived(library.playlists.find((p) => p.id === id));
  const tracks = $derived(ids.map((i) => library.byId.get(i)).filter((t): t is Track => !!t));
  const cover = $derived(tracks.find((t) => t.cover)?.cover ?? null);

  async function load() {
    ids = await api.playlistTracks(id);
  }

  $effect(() => {
    id;
    library.playlists; // se recarga cuando cambian los conteos (agregar/quitar)
    confirmDelete = false;
    load();
  });

  function startEdit() {
    draft = playlist?.name ?? "";
    editing = true;
  }

  async function saveName() {
    editing = false;
    const name = draft.trim();
    if (name && name !== playlist?.name) {
      await api.renamePlaylist(id, name);
      await library.loadPlaylists();
    }
  }

  async function remove() {
    await api.deletePlaylist(id);
    await library.loadPlaylists();
    nav.go({ name: "home" });
  }

  function focus(el: HTMLInputElement) {
    el.focus();
    el.select();
  }
</script>

<div class="view">
  {#if playlist}
    <DetailHeader kind={t("kind.playlist")} title={playlist.name} {cover} {tracks}>
      {#snippet titleSlot()}
        {#if editing}
          <input
            class="name-input"
            bind:value={draft}
            use:focus
            onblur={saveName}
            onkeydown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") editing = false;
            }}
          />
        {:else}
          <h1 class="editable" title={t("playlist.rename")} onclick={startEdit} onkeydown={() => {}}>{playlist.name}</h1>
        {/if}
      {/snippet}
      {#snippet actions()}
        {#if confirmDelete}
          <span class="confirm">{t("playlist.confirm")} <small>{t("playlist.keepSongs")}</small></span>
          <button class="pill danger" onclick={remove}>{t("playlist.delete")}</button>
          <button class="pill" onclick={() => (confirmDelete = false)}>{t("playlist.cancel")}</button>
        {:else}
          <button class="icon-btn lg" onclick={exportM3U} disabled={!tracks.length} title={t("playlist.export")}><Icon name="exportf" size={20} /></button>
          <button class="icon-btn lg" onclick={() => (confirmDelete = true)} title={t("playlist.deleteTitle")}><Icon name="trash" size={20} /></button>
        {/if}
      {/snippet}
    </DetailHeader>

    {#if tracks.length}
      <TrackList {tracks} playlistId={id} />
    {:else}
      <p class="empty">{t("playlist.empty")} <b>{t("menu.addPlaylist")}</b>.</p>
    {/if}
  {:else}
    <p class="empty">{t("playlist.gone")}</p>
  {/if}
</div>

<style>
  .editable {
    cursor: text;
  }
  .name-input {
    font-family: "Segoe UI Variable Display", "Segoe UI", sans-serif;
    font-size: clamp(32px, 5vw, 64px);
    font-weight: 800;
    letter-spacing: -0.02em;
    background: var(--hover);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 0 8px;
    outline: none;
    width: 100%;
    color: var(--text);
  }
  .icon-btn.lg {
    width: 44px;
    height: 44px;
  }
  .confirm {
    font-size: 13.5px;
    color: var(--text-2);
  }
  .confirm small {
    color: var(--muted);
  }
  .danger {
    background: var(--text);
    color: var(--surface);
    border-color: var(--text);
  }
</style>
