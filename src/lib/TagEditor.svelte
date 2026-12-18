<script lang="ts">
  import { t } from "./i18n.svelte";
  import { api, type TagEdit, type Track } from "./api";
  import { library } from "./library.svelte";
  import { player } from "./player.svelte";
  import { ui } from "./ui.svelte";
  import { DEMO } from "./demo";
  import Modal from "./Modal.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  let { tracks }: { tracks: Track[] } = $props();
  const single = tracks.length === 1;
  const first = tracks[0];
  /** En modo álbum, un campo solo se muestra lleno si todas las canciones coinciden. */
  const same = <K extends keyof Track>(k: K) => (tracks.every((x) => x[k] === first[k]) ? first[k] : null);

  let title = $state(first.title);
  let artist = $state(String(same("artist") ?? ""));
  let album = $state(String(same("album") ?? ""));
  let albumArtist = $state(String(same("albumArtist") ?? ""));
  let year = $state(same("year") != null ? String(same("year")) : "");
  let genre = $state(String(same("genre") ?? ""));
  let trackNo = $state(first.trackNo != null ? String(first.trackNo) : "");
  let saving = $state(false);
  let error = $state<string | null>(null);

  const num = (s: string) => (s.trim() && !isNaN(Number(s)) ? Math.round(Number(s)) : null);

  async function save() {
    saving = true;
    error = null;
    try {
      for (const tr of tracks) {
        const edit: TagEdit = {
          title: single ? title.trim() : tr.title,
          artist: artist.trim() || tr.artist,
          album: album.trim() || tr.album,
          albumArtist: albumArtist.trim() || (single ? "" : tr.albumArtist),
          year: year.trim() ? num(year) : single ? null : tr.year,
          genre: genre.trim() || (single ? "" : (tr.genre ?? "")),
          trackNo: single ? num(trackNo) : tr.trackNo,
        };
        if (!DEMO) await api.editTags(tr.id, edit);
      }
      if (!DEMO) await library.load();
      player.flash(t("edit.saved"));
      ui.editing = null;
    } catch (e) {
      error = String(e);
    } finally {
      saving = false;
    }
  }
</script>

<Modal title={single ? t("edit.titleSong") : t("edit.titleAlbum", { n: tracks.length })} onclose={() => (ui.editing = null)}>
  <div class="top">
    <Cover src={first.cover} size={96} radius={8} />
    <div class="cover-actions">
      <button class="link-btn" onclick={() => (ui.coverFor = tracks)}><Icon name="image" size={15} /> {t("cover.change")}</button>
      {#if single}<span class="path" title={first.path}>{first.path}</span>{/if}
    </div>
  </div>
  <div class="grid">
    {#if single}
      <label class="wide">{t("edit.title")}<input bind:value={title} /></label>
    {/if}
    <label>{t("edit.artist")}<input bind:value={artist} placeholder={single ? "" : t("edit.mixed")} /></label>
    <label>{t("edit.album")}<input bind:value={album} placeholder={single ? "" : t("edit.mixed")} /></label>
    <label>{t("edit.albumArtist")}<input bind:value={albumArtist} placeholder={single ? "" : t("edit.mixed")} /></label>
    <label>{t("edit.genre")}<input bind:value={genre} placeholder={single ? "" : t("edit.mixed")} /></label>
    <label>{t("edit.year")}<input bind:value={year} inputmode="numeric" placeholder={single ? "" : t("edit.mixed")} /></label>
    {#if single}
      <label>{t("edit.trackNo")}<input bind:value={trackNo} inputmode="numeric" /></label>
    {/if}
  </div>
  <p class="note">{t("edit.note")}</p>
  {#if error}<p class="error">{error}</p>{/if}
  {#snippet footer()}
    <button class="btn" onclick={() => (ui.editing = null)}>{t("common.cancel")}</button>
    <button class="btn primary" onclick={save} disabled={saving || (single && !title.trim())}>{saving ? t("edit.saving") : t("common.save")}</button>
  {/snippet}
</Modal>

<style>
  .top {
    display: flex;
    gap: 16px;
    align-items: center;
    margin-bottom: 16px;
  }
  .cover-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .link-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    font-size: 13.5px;
    color: var(--accent);
  }
  .path {
    font-size: 11.5px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px 14px;
  }
  .wide {
    grid-column: span 2;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 12.5px;
    color: var(--text-2);
  }
  input {
    height: 36px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font-size: 14px;
    outline: none;
  }
  input:focus {
    border-color: var(--accent);
  }
  .note {
    font-size: 12px;
    color: var(--muted);
    margin: 14px 0 0;
  }
  .error {
    color: #e5484d;
    font-size: 13px;
  }
</style>
