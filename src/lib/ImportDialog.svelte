<script lang="ts">
  import { open } from "@tauri-apps/plugin-dialog";
  import { t } from "./i18n.svelte";
  import { api, type Track } from "./api";
  import { library } from "./library.svelte";
  import { nav } from "./nav.svelte";
  import { player } from "./player.svelte";
  import { ui } from "./ui.svelte";
  import { DEMO } from "./demo";
  import { matchAll, parseM3U, parseSpotify, type Wanted } from "./importers";
  import Modal from "./Modal.svelte";
  import Icon from "./Icon.svelte";

  interface Row {
    name: string;
    found: Track[];
    missing: Wanted[];
    total: number;
    on: boolean;
    showMissing: boolean;
  }

  let rows = $state<Row[]>([]);
  let error = $state<string | null>(null);
  let busy = $state(false);

  function load(lists: { name: string; items: Wanted[] }[]) {
    rows = lists.map((l) => {
      const m = matchAll(l.items, library.tracks);
      return { name: l.name, ...m, total: l.items.length, on: m.found.length > 0, showMissing: false };
    });
    if (!rows.length) error = t("import.nothing");
  }

  async function pick() {
    error = null;
    if (DEMO) return demo();
    const path = await open({
      multiple: false,
      filters: [{ name: t("import.files"), extensions: ["csv", "json", "m3u", "m3u8"] }],
    });
    if (typeof path !== "string") return;
    try {
      const text = await api.readText(path);
      const name = path.replace(/^.*[\\/]/, "");
      load(/\.m3u8?$/i.test(name) ? [parseM3U(text, path)] : parseSpotify(text, name));
    } catch (e) {
      error = t("import.bad", { e: String(e) });
    }
  }

  function demo() {
    const csv =
      "Track Name,Artist Name(s),Album Name\nLuz de Tarde,Mira Solano,Casa de Luz\nOverdrive,Neon Atlas,City of Signals\nCanopy,Lumen & Moss,Slow Bloom\nBohemian Rhapsody - Remastered 2011,Queen,A Night at the Opera\nExit 9,Neon Atlas,Night Drive EP\n";
    load(parseSpotify(csv, "Mi playlist de Spotify.csv"));
  }

  async function create() {
    busy = true;
    let last = 0;
    try {
      for (const r of rows.filter((r) => r.on && r.found.length)) {
        last = await api.createPlaylist(r.name);
        await api.addToPlaylist(last, r.found.map((x) => x.id));
      }
      await library.loadPlaylists();
      const n = rows.filter((r) => r.on && r.found.length).length;
      player.flash(t("import.done", { n }));
      ui.importing = false;
      if (last) nav.go({ name: "playlist", id: last });
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }

  const selected = $derived(rows.filter((r) => r.on && r.found.length).length);
</script>

<Modal title={t("import.title")} width={620} onclose={() => (ui.importing = false)}>
  {#if !rows.length}
    <div class="intro">
      <div class="src">
        <span class="logo sp"><Icon name="note" size={20} /></span>
        <div>
          <b>Spotify</b>
          <p>{t("import.spotifyHow")}</p>
        </div>
      </div>
      <div class="src">
        <span class="logo"><Icon name="list" size={20} /></span>
        <div>
          <b>M3U</b>
          <p>{t("import.m3uHow")}</p>
        </div>
      </div>
      <button class="primary" onclick={pick}><Icon name="folder" size={16} /> {t("import.pick")}</button>
    </div>
  {:else}
    <p class="lead">{t("import.lead")}</p>
    <ul class="rows">
      {#each rows as r, i (i)}
        <li>
          <label class="row">
            <input type="checkbox" bind:checked={r.on} disabled={!r.found.length} />
            <span class="name">{r.name}</span>
            <span class="count" class:full={r.found.length === r.total}>{t("import.count", { a: r.found.length, b: r.total })}</span>
          </label>
          <div class="meter"><i style="width: {(r.found.length / Math.max(1, r.total)) * 100}%"></i></div>
          {#if r.missing.length}
            <button class="link" onclick={() => (r.showMissing = !r.showMissing)}>{t("import.missing", { n: r.missing.length })}</button>
            {#if r.showMissing}
              <ul class="missing">
                {#each r.missing.slice(0, 200) as w, k (k)}<li>{w.title}{w.artist ? ` · ${w.artist}` : ""}</li>{/each}
              </ul>
            {/if}
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if error}<p class="error">{error}</p>{/if}
  {#snippet footer()}
    {#if rows.length}
      <button class="ghost" onclick={() => ((rows = []), (error = null))}>{t("import.other")}</button>
      <button class="primary" onclick={create} disabled={!selected || busy}>{t("import.create", { n: selected })}</button>
    {/if}
  {/snippet}
</Modal>

<style>
  .intro {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .src {
    display: flex;
    gap: 14px;
    align-items: flex-start;
  }
  .src p {
    margin: 3px 0 0;
    font-size: 13px;
    color: var(--text-2);
    line-height: 1.5;
  }
  .logo {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: grid;
    place-items: center;
    background: var(--hover);
  }
  .logo.sp {
    background: #1ed760;
    color: #000;
  }
  .primary {
    align-self: flex-start;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 18px;
    border-radius: 20px;
    background: var(--play-bg);
    color: var(--play-fg);
    font-weight: 700;
  }
  .primary:disabled {
    opacity: 0.4;
  }
  .ghost {
    padding: 10px 16px;
    border-radius: 20px;
    font-weight: 600;
    color: var(--text-2);
  }
  .lead {
    margin: 0 0 12px;
    color: var(--text-2);
    font-size: 13px;
  }
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-height: 50vh;
    overflow: auto;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
  }
  .name {
    flex: 1;
    font-weight: 600;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .count {
    font-size: 12.5px;
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
  }
  .count.full {
    color: var(--accent);
  }
  .meter {
    height: 4px;
    border-radius: 2px;
    background: var(--hover);
    margin: 7px 0 0 26px;
  }
  .meter i {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: var(--accent);
  }
  .link {
    margin: 6px 0 0 26px;
    font-size: 12px;
    color: var(--text-2);
    text-decoration: underline;
  }
  .missing {
    margin: 6px 0 0 26px;
    padding-left: 16px;
    font-size: 12px;
    color: var(--muted);
    line-height: 1.6;
  }
  .error {
    color: #e5484d;
    font-size: 13px;
  }
</style>
