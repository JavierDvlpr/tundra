<script lang="ts">
  import { t } from "./i18n.svelte";
  import { local as l } from "./locale";
  import { api, norm, type CoverHit, type TagEdit, type Track } from "./api";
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
  let tags=$state<string[]>([]);
  async function findGenres(){
    searching=true;error=null;tags=[];
    try{
      const {invoke}=await import("@tauri-apps/api/core");
      tags=await invoke<string[]>("genre_tags",{artist:artist.split(/ feat\./i)[0],title,duration:first.duration});
      if(!tags.length)error="MusicBrainz · Sin etiquetas para esta versión";
    }catch{error=t("cover.offline")}finally{searching=false}
  }
  let trackNo = $state(first.trackNo != null ? String(first.trackNo) : "");
  let saving = $state(false);
  let error = $state<string | null>(null);

  let suggestion=$state.raw<CoverHit|null>(null);
  let artwork=$state(false);
  let searching=$state(false);

  async function correct() {
    searching=true; error=null;suggestion=null;artwork=false;
    try {
      if(single) {
        title=title.replace(/\s*[\[(](?:official\s+)?(?:music video|video oficial|video|audio|lyrics?|visualizer|hd|4k)[\])]\s*/gi," ").trim();
        const parts=title.split(/\s+[-–—]\s+/);
        if(parts.length===2 && (!artist || artist===t("unknown.artist") || norm(parts[0])===norm(artist))) {
          artist=parts[0];title=parts[1];
        }
      }
      const query=album && album!==t("unknown.album") ? album : title;
      const author=albumArtist && albumArtist!==t("unknown.artist") ? albumArtist : artist;
      if (DEMO) {error=l("La búsqueda en línea requiere la app.","Online search requires the app.");return}
      const matches=await api.searchCovers(author,query);
      const best=matches.find(x=>norm(x.title)===norm(query)&&norm(x.artist)===norm(author));
      if(!best){error=l("Sin coincidencia exacta. Prueba Cambiar carátula.","No exact match. Try Change cover.");return}
      suggestion=best;album=best.title;albumArtist=best.artist;
      if(best.year && /^\d{4}$/.test(best.year))year=best.year;
      artwork=!first.cover;
    }catch{error=t("cover.offline")} finally {searching=false}
  }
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
      if (!DEMO && suggestion && artwork) await api.setCover(tracks.map(x=>x.id),suggestion.url);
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
  <button class="btn" disabled={searching||saving} onclick={correct}>{searching?"…":l("Autocompletar con MusicBrainz","Autofill with MusicBrainz")}</button>
  {#if suggestion}
    <label class="proposal"><img src={suggestion.thumb} width="60" height="60" alt="" onerror={()=>artwork=false}/>
      <input type="checkbox" bind:checked={artwork}/>{l("Usar esta portada al guardar","Apply this cover on save")}</label>
  {/if}
  <div class="grid">
    {#if single}
      <label class="wide">{t("edit.title")}<input bind:value={title} /></label>
    {/if}
    <label>{t("edit.artist")}<input bind:value={artist} placeholder={single ? "" : t("edit.mixed")} /></label>
    <label>{t("edit.album")}<input bind:value={album} placeholder={single ? "" : t("edit.mixed")} /></label>
    <label>{t("edit.albumArtist")}<input bind:value={albumArtist} placeholder={single ? "" : t("edit.mixed")} /></label>
    <label>{t("edit.genre")}<input bind:value={genre} placeholder={single ? "" : t("edit.mixed")} /></label>
    <small>Salsa &gt; Salsa romántica; Vallenato</small>
    {#if single && !DEMO}
      <button class="btn" disabled={searching} onclick={findGenres}>MusicBrainz · Buscar géneros</button>
      {#each tags as tag}<button class="btn" onclick={()=>genre=[...new Set([...genre.split(";").map(x=>x.trim()).filter(Boolean),tag])].join("; ")}>+ {tag}</button>{/each}
    {/if}
    <label>{t("edit.year")}<input bind:value={year} inputmode="numeric" placeholder={single ? "" : t("edit.mixed")} /></label>
    {#if single}
      <label>{t("edit.trackNo")}<input bind:value={trackNo} inputmode="numeric" /></label>
    {/if}
  </div>
  <p class="note">{t("edit.note")}</p>
  {#if error}<p class="error">{error}</p>{/if}
  {#snippet footer()}
    <button class="btn" onclick={() => (ui.editing = null)}>{t("common.cancel")}</button>
    <button class="btn primary" onclick={save} disabled={searching || saving || (single && !title.trim())}>{saving ? t("edit.saving") : t("common.save")}</button>
  {/snippet}
</Modal>

<style>
  .proposal{display:flex;align-items:center;gap:10px;margin:12px 0}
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
