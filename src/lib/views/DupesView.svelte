<script lang="ts">
  import { t } from "../i18n.svelte";
  import { api, fmtTime, type Track } from "../api";
  import { library } from "../library.svelte";
  import { player } from "../player.svelte";
  import { stats } from "../stats.svelte";
  import { findDuplicates } from "../importers";
  import { DEMO } from "../demo";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";

  const groups = $derived(findDuplicates(library.tracks));
  const extra = $derived(groups.reduce((n, g) => n + g.length - 1, 0));
  const ext = (p: string) => p.replace(/^.*\./, "").toUpperCase();
  const folder = (p: string) => p.replace(/[\\/][^\\/]*$/, "");
  /** La "mejor" copia: formato sin pérdida primero, luego la más escuchada. */
  function best(g: Track[]): number {
    const rank = (x: Track) => (/\.(flac|wav|alac|aiff?)$/i.test(x.path) ? 1000 : 0) + (stats.counts.get(x.id) ?? 0);
    return g.reduce((b, x) => (rank(x) > rank(b) ? x : b), g[0]).id;
  }
</script>

<div class="view dupes">
  <h1 class="view-title">{t("dupes.title")}</h1>
  <p class="lead">
    {#if groups.length}{t("dupes.summary", { g: groups.length, n: extra })}{:else}{t("dupes.none")}{/if}
  </p>
  <p class="hint">{t("dupes.hint")}</p>

  {#each groups as g, gi (gi)}
    {@const keep = best(g)}
    <section class="group">
      <header>
        <Cover src={g[0].cover} size={44} radius={4} />
        <div class="h">
          <b>{g[0].title}</b>
          <span>{g[0].artist}</span>
        </div>
        <span class="n">×{g.length}</span>
      </header>
      {#each g as x (x.id)}
        <div class="copy">
          <span class="fmt">{ext(x.path)}</span>
          <div class="where">
            <span class="album">{x.album}{#if x.id === keep}<em>{t("dupes.best")}</em>{/if}</span>
            <code title={x.path}>{folder(x.path)}</code>
          </div>
          <span class="dur">{fmtTime(x.duration)}</span>
          <button class="icon-btn" onclick={() => player.playList([x])} title={t("player.play")}><Icon name="play" size={15} /></button>
          <button class="icon-btn" onclick={() => !DEMO && api.revealFile(x.path)} title={t("dupes.reveal")}><Icon name="folder" size={16} /></button>
        </div>
      {/each}
    </section>
  {/each}
</div>

<style>
  .dupes {
    max-width: 900px;
  }
  .lead {
    font-size: 15px;
    margin: 0 0 4px;
  }
  .hint {
    color: var(--text-2);
    font-size: 13px;
    margin: 0 0 22px;
  }
  .group {
    background: var(--surface-2);
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
  }
  header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
  }
  .h {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .h span {
    font-size: 13px;
    color: var(--text-2);
  }
  .n {
    font-weight: 800;
    color: var(--accent);
  }
  .copy {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 7px 0;
    border-top: 1px solid var(--line);
  }
  .fmt {
    width: 46px;
    text-align: center;
    font-size: 11px;
    font-weight: 700;
    padding: 3px 0;
    border-radius: 4px;
    background: var(--hover);
  }
  .where {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .album {
    font-size: 13px;
  }
  .album em {
    font-style: normal;
    font-size: 11px;
    font-weight: 700;
    color: var(--accent);
    margin-left: 8px;
  }
  code {
    font-family: "Cascadia Mono", Consolas, monospace;
    font-size: 11.5px;
    color: var(--text-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dur {
    font-size: 12.5px;
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
  }
</style>
