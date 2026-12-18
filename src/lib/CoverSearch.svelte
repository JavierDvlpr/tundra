<script lang="ts">
  import { open } from "@tauri-apps/plugin-dialog";
  import { t } from "./i18n.svelte";
  import { api, type CoverHit, type Track } from "./api";
  import { library } from "./library.svelte";
  import { player } from "./player.svelte";
  import { ui } from "./ui.svelte";
  import { DEMO } from "./demo";
  import Modal from "./Modal.svelte";
  import Icon from "./Icon.svelte";

  let { tracks }: { tracks: Track[] } = $props();
  let artist = $state(tracks[0].albumArtist || tracks[0].artist);
  let album = $state(tracks[0].album);
  let hits = $state<CoverHit[] | null>(null);
  let busy = $state(false);
  let applying = $state<string | null>(null);
  let error = $state<string | null>(null);

  async function search() {
    busy = true;
    error = null;
    try {
      hits = await api.searchCovers(artist.trim(), album.trim());
    } catch (e) {
      error = t("cover.offline");
      hits = [];
    } finally {
      busy = false;
    }
  }

  async function apply(source: string) {
    applying = source;
    error = null;
    try {
      if (!DEMO) {
        await api.setCover(tracks.map((x) => x.id), source);
        await library.load();
      }
      player.flash(t("cover.saved"));
      ui.coverFor = null;
      ui.editing = null;
    } catch (e) {
      error = String(e);
    } finally {
      applying = null;
    }
  }

  async function pickFile() {
    const f = await open({ filters: [{ name: t("cover.images"), extensions: ["jpg", "jpeg", "png"] }] });
    if (typeof f === "string") apply(f);
  }

  $effect(() => {
    search();
  });
</script>

<Modal title={t("cover.title")} width={720} onclose={() => (ui.coverFor = null)}>
  <form class="q" onsubmit={(e) => { e.preventDefault(); search(); }}>
    <input bind:value={artist} placeholder={t("edit.artist")} />
    <input bind:value={album} placeholder={t("edit.album")} />
    <button class="btn-s" disabled={busy}><Icon name="search" size={15} /> {t("cover.search")}</button>
  </form>
  {#if busy}
    <p class="msg">{t("cover.searching")}</p>
  {:else if hits && !hits.length}
    <p class="msg">{error ?? t("cover.none")}</p>
  {:else if hits}
    <div class="grid">
      {#each hits as h (h.url)}
        <button class="hit" onclick={() => apply(h.url)} disabled={!!applying}>
          <img src={h.thumb} alt="" loading="lazy" onerror={(e) => ((e.currentTarget as HTMLElement).closest(".hit") as HTMLElement).style.display = "none"} />
          <strong>{h.title}</strong>
          <small>{h.artist}{h.year ? ` · ${h.year}` : ""}</small>
          {#if applying === h.url}<span class="busy">{t("cover.applying")}</span>{/if}
        </button>
      {/each}
    </div>
  {/if}
  {#if error && hits?.length}<p class="msg">{error}</p>{/if}
  <p class="credit">{t("cover.credit", { n: tracks.length })}</p>
  {#snippet footer()}
    <button class="btn" onclick={pickFile} disabled={!!applying}>{t("cover.fromFile")}</button>
  {/snippet}
</Modal>

<style>
  .q {
    display: flex;
    gap: 8px;
    margin-bottom: 14px;
  }
  input {
    flex: 1;
    height: 36px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    outline: none;
  }
  input:focus {
    border-color: var(--accent);
  }
  .btn-s {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 14px;
    border-radius: 18px;
    background: var(--play-bg);
    color: var(--play-fg);
    font-weight: 600;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
  }
  .hit {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 4px;
    text-align: left;
    padding: 8px;
    border-radius: 8px;
    min-width: 0;
  }
  .hit:hover {
    background: var(--hover);
  }
  .hit img {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: 6px;
    background: var(--surface);
  }
  .hit strong,
  .hit small {
    font-size: 12.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .hit small {
    color: var(--text-2);
  }
  .busy {
    position: absolute;
    inset: 8px 8px auto;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    border-radius: 6px;
    font-size: 12.5px;
  }
  .msg {
    color: var(--text-2);
  }
  .credit {
    font-size: 11.5px;
    color: var(--muted);
    margin: 14px 0 0;
  }
</style>
