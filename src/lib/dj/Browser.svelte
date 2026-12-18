<script lang="ts">
  import { t as tr } from "../i18n.svelte";
  import { fmtTime, norm, type Track } from "../api";
  import { library } from "../library.svelte";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";
  import { mixer } from "./engine.svelte";
  import { compatible, keyName } from "./keys";

  let q = $state("");
  let sort = $state<"title" | "artist" | "bpm" | "key">("artist");
  /** Tonalidad del deck que está sonando, para marcar canciones que combinan. */
  const liveKey = $derived(mixer.a.playing ? mixer.a.key : mixer.b.playing ? mixer.b.key : (mixer.a.key ?? mixer.b.key));

  const words = $derived(norm(q).split(/\s+/).filter(Boolean));
  const list = $derived.by(() => {
    let l = words.length
      ? library.tracks.filter((t) => {
          const n = norm(`${t.title} ${t.artist} ${t.album}`);
          return words.every((w) => n.includes(w));
        })
      : [...library.tracks];
    if (sort === "title") l.sort((a, b) => a.title.localeCompare(b.title, "es"));
    else if (sort === "bpm") l.sort((a, b) => (a.bpm ?? 999) - (b.bpm ?? 999));
    else if (sort === "key")
      l.sort((a, b) => Number(compatible(b.musicKey, liveKey)) - Number(compatible(a.musicKey, liveKey)) || (parseInt(a.musicKey ?? "99") - parseInt(b.musicKey ?? "99")));
    return l.slice(0, 400);
  });

  /** Doble clic: al deck que no está sonando. */
  function auto(t: Track) {
    const d = !mixer.a.playing ? mixer.a : !mixer.b.playing ? mixer.b : null;
    d?.load(t);
  }
</script>

<section class="browser">
  <div class="bar">
    <label class="search">
      <Icon name="search" size={15} />
      <input bind:value={q} placeholder={tr("browser.search")} spellcheck="false" />
    </label>
    <div class="sort">
      {tr("browser.sort")}
      <button class:on={sort === "artist"} onclick={() => (sort = "artist")}>{tr("browser.artist")}</button>
      <button class:on={sort === "title"} onclick={() => (sort = "title")}>{tr("browser.title")}</button>
      <button class:on={sort === "bpm"} onclick={() => (sort = "bpm")}>BPM</button>
      <button class:on={sort === "key"} onclick={() => (sort = "key")} title={tr("browser.keySortTitle")}>{tr("dj.key")}</button>
    </div>
  </div>
  <div class="rows">
    {#each list as t (t.id)}
      {@const inA = mixer.a.track?.id === t.id}
      {@const inB = mixer.b.track?.id === t.id}
      <div class="row" role="button" tabindex="-1" ondblclick={() => auto(t)}>
        <Cover src={t.cover} size={32} radius={3} />
        <span class="t">{t.title}</span>
        <span class="a">{t.artist}</span>
        <span class="n">{t.bpm ? t.bpm.toFixed(1) : "—"}</span>
        <span class="n k" class:match={compatible(t.musicKey, liveKey)} title={keyName(t.musicKey)}>{t.musicKey ?? "—"}</span>
        <span class="n">{fmtTime(t.duration)}</span>
        <button class="load" class:on={inA} onclick={() => mixer.a.load(t)} title={tr("browser.loadA")}>A</button>
        <button class="load" class:on={inB} onclick={() => mixer.b.load(t)} title={tr("browser.loadB")}>B</button>
      </div>
    {:else}
      <p class="none">{library.tracks.length ? tr("browser.noMatch") : tr("browser.emptyLib")}</p>
    {/each}
  </div>
</section>

<style>
  .browser {
    background: var(--surface);
    border-radius: var(--radius);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 10px 12px;
    border-bottom: 1px solid var(--line);
  }
  .search {
    flex: 0 1 320px;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 32px;
    padding: 0 12px;
    border-radius: 16px;
    background: var(--hover);
    color: var(--text-2);
  }
  .search input {
    flex: 1;
    border: 0;
    background: none;
    outline: none;
    color: var(--text);
    min-width: 0;
  }
  .sort {
    font-size: 12px;
    color: var(--muted);
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .sort button {
    padding: 3px 8px;
    border-radius: 10px;
    color: var(--text-2);
  }
  .sort button.on {
    background: var(--active);
    color: var(--text);
    font-weight: 600;
  }
  .rows {
    overflow-y: auto;
    padding: 4px 6px 8px;
    flex: 1;
  }
  .row {
    display: grid;
    grid-template-columns: 32px minmax(0, 3fr) minmax(0, 2fr) 52px 40px 48px 28px 28px;
    align-items: center;
    gap: 12px;
    padding: 4px 8px;
    border-radius: 5px;
    font-size: 13px;
    content-visibility: auto;
    contain-intrinsic-size: auto 40px;
  }
  .row:hover {
    background: var(--hover);
  }
  .t,
  .a {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .a {
    color: var(--text-2);
  }
  .n {
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: var(--text-2);
    font-size: 12px;
  }
  .load {
    width: 26px;
    height: 24px;
    border-radius: 4px;
    font-weight: 800;
    font-size: 11px;
    background: var(--hover);
    color: var(--text-2);
  }
  .load:hover {
    background: var(--play-bg);
    color: var(--play-fg);
  }
  .load.on {
    background: var(--accent);
    color: var(--surface);
  }
  .none {
    color: var(--muted);
    padding: 16px;
    font-size: 13px;
  }
  .k.match {
    color: var(--accent);
    font-weight: 700;
  }
</style>
