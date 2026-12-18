<script lang="ts">
  import { save } from "@tauri-apps/plugin-dialog";
  import { t, i18n } from "../i18n.svelte";
  import { api, fmtLong } from "../api";
  import { library, albumKey } from "../library.svelte";
  import { nav } from "../nav.svelte";
  import { player } from "../player.svelte";
  import { stats } from "../stats.svelte";
  import { summarize, type Period } from "../statsdata";
  import { renderCard } from "../sharecard";
  import { DEMO } from "../demo";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";

  let period = $state<Period>("year");
  let hover = $state<number | null>(null);
  let sharing = $state(false);

  $effect(() => {
    stats.load();
  });

  const s = $derived(summarize(stats.plays, library.byId, period));
  const maxHour = $derived(Math.max(1, ...s.hours));
  const periodLabel = $derived(
    period === "month" ? t("stats.month") : period === "year" ? t("stats.yearN", { y: new Date().getFullYear() }) : t("stats.all"),
  );
  const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

  async function share() {
    sharing = true;
    try {
      const canvas = await renderCard(s, {
        heading: t("stats.cardHeading"),
        period: periodLabel,
        minutesLabel: t("stats.minutes"),
        topArtistLabel: t("stats.topArtist"),
        topSongsLabel: t("stats.topSongs"),
        playsLabel: (n) => t("stats.plays", { n }),
        streakLabel: t("stats.cardStreak", { n: s.longestStreak }),
      });
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (!blob) return;
      if (DEMO) {
        window.open(URL.createObjectURL(blob));
        return;
      }
      const path = await save({
        defaultPath: `Tundra-${period === "year" ? new Date().getFullYear() : period}.png`,
        filters: [{ name: "PNG", extensions: ["png"] }],
      });
      if (!path) return;
      await api.saveFile(path, new Uint8Array(await blob.arrayBuffer()));
      player.flash(t("stats.saved"));
    } catch (e) {
      player.flash(String(e));
    } finally {
      sharing = false;
    }
  }
</script>

<div class="view">
  <div class="head">
    <h1 class="view-title">{t("stats.title")}</h1>
    <div class="periods" role="radiogroup">
      {#each [["month", t("stats.month")], ["year", t("stats.yearN", { y: new Date().getFullYear() })], ["all", t("stats.all")]] as [id, label] (id)}
        <button class="pill" class:on={period === id} role="radio" aria-checked={period === id} onclick={() => (period = id as Period)}>{label}</button>
      {/each}
    </div>
    <button class="share" onclick={share} disabled={sharing || !s.plays}>
      <Icon name="share" size={16} />
      {t("stats.share")}
    </button>
  </div>

  {#if !stats.loaded}
    <div class="empty">{t("stats.loading")}</div>
  {:else if !s.plays}
    <div class="empty">{t("stats.empty")}</div>
  {:else}
    <div class="tiles">
      <div class="tile hero">
        <span class="n">{s.minutes.toLocaleString(i18n.lang)}</span>
        <span class="l">{t("stats.minutes")}</span>
        <span class="sub">{fmtLong(s.minutes * 60)}</span>
      </div>
      <div class="tile">
        <span class="n">{s.plays.toLocaleString(i18n.lang)}</span>
        <span class="l">{t("stats.playsTotal")}</span>
      </div>
      <div class="tile">
        <span class="n">{s.songs}</span>
        <span class="l">{t("stats.songs")}</span>
      </div>
      <div class="tile">
        <span class="n">{s.artists}</span>
        <span class="l">{t("stats.artists")}</span>
      </div>
      <div class="tile">
        <span class="n"><Icon name="flame" size={22} /> {s.longestStreak}</span>
        <span class="l">{t("stats.streak")}</span>
        <span class="sub">{t("stats.currentStreak", { n: s.currentStreak })}</span>
      </div>
    </div>

    <div class="cols">
      <section>
        <h2 class="section-title">{t("stats.topSongs")}</h2>
        <ol class="rank">
          {#each s.topTracks.slice(0, 10) as r, i (r.item.id)}
            <li>
              <button onclick={() => player.playList(s.topTracks.slice(0, 50).map((x) => x.item), i)}>
                <span class="pos">{i + 1}</span>
                <Cover src={r.item.cover} size={44} radius={4} />
                <span class="txt"><strong>{r.item.title}</strong><small>{r.item.artist}</small></span>
                <span class="count">{t("stats.plays", { n: r.plays })}</span>
              </button>
            </li>
          {/each}
        </ol>
      </section>
      <section>
        <h2 class="section-title">{t("stats.topArtists")}</h2>
        <ol class="rank">
          {#each s.topArtists.slice(0, 10) as r, i (r.item)}
            {@const ar = library.artist(r.item)}
            <li>
              <button onclick={() => nav.go({ name: "artist", artist: ar?.name ?? r.item })}>
                <span class="pos">{i + 1}</span>
                <Cover src={ar?.cover ?? null} size={44} round />
                <span class="txt"><strong>{r.item}</strong><small>{fmtLong(r.secs)}</small></span>
                <span class="count">{t("stats.plays", { n: r.plays })}</span>
              </button>
            </li>
          {/each}
        </ol>
      </section>
    </div>

    <h2 class="section-title">{t("stats.topAlbums")}</h2>
    <div class="albums">
      {#each s.topAlbums.slice(0, 6) as r (albumKey(r.item))}
        <button class="alb" onclick={() => nav.go({ name: "album", key: albumKey(r.item) })}>
          <div class="art"><Cover src={r.item.cover} size="100%" radius={6} /></div>
          <strong>{r.item.album}</strong>
          <small>{t("stats.plays", { n: r.plays })}</small>
        </button>
      {/each}
    </div>

    <h2 class="section-title">{t("stats.byHour")}</h2>
    <p class="caption">{t("stats.peak", { h: hourLabel(s.peakHour) })}</p>
    <div class="chart" role="img" aria-label={t("stats.byHour")}>
      <div class="bars">
        {#each s.hours as n, h (h)}
          <div
            class="col"
            role="presentation"
            onmouseenter={() => (hover = h)}
            onmouseleave={() => (hover = null)}
          >
            <div class="bar" class:peak={h === s.peakHour} style="height: {(n / maxHour) * 100}%">
              {#if hover === h}
                <div class="tip">{hourLabel(h)}<br /><b>{t("stats.plays", { n })}</b></div>
              {/if}
            </div>
          </div>
        {/each}
      </div>
      <div class="axis">
        {#each [0, 6, 12, 18, 23] as h (h)}<span style="left: {(h + 0.5) / 24 * 100}%">{hourLabel(h)}</span>{/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 20px;
  }
  .head .view-title {
    margin: 0;
  }
  .periods {
    display: flex;
    gap: 6px;
  }
  .pill.on {
    background: var(--text);
    color: var(--bg);
  }
  .share {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 16px;
    border-radius: 20px;
    background: var(--play-bg);
    color: var(--play-fg);
    font-weight: 600;
    font-size: 13.5px;
  }
  .share:disabled {
    opacity: 0.5;
  }
  .tiles {
    display: grid;
    grid-template-columns: 1.6fr repeat(4, 1fr);
    gap: 12px;
    margin-bottom: 28px;
  }
  .tile {
    background: var(--surface-2);
    border-radius: var(--radius);
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .tile .n {
    font-size: 30px;
    font-weight: 800;
    display: flex;
    align-items: center;
    gap: 6px;
    font-variant-numeric: tabular-nums;
  }
  .tile.hero .n {
    font-size: 44px;
    color: var(--accent);
  }
  .tile .l {
    font-size: 13px;
    color: var(--text-2);
  }
  .tile .sub {
    font-size: 12px;
    color: var(--muted);
  }
  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 28px;
  }
  .rank {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .rank button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 8px;
    border-radius: 6px;
    text-align: left;
  }
  .rank button:hover {
    background: var(--hover);
  }
  .pos {
    width: 22px;
    text-align: right;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .txt {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .txt strong,
  .txt small {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .txt small,
  .count {
    font-size: 12.5px;
    color: var(--text-2);
  }
  .albums {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 16px;
    margin-bottom: 12px;
  }
  .alb {
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: left;
    padding: 10px;
    border-radius: var(--radius);
  }
  .art {
    aspect-ratio: 1;
    width: 100%;
  }
  .alb:hover {
    background: var(--hover);
  }
  .alb strong {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 14px;
  }
  .alb small {
    color: var(--text-2);
    font-size: 12.5px;
  }
  .caption {
    margin: -6px 0 12px;
    font-size: 13px;
    color: var(--text-2);
  }
  .chart {
    position: relative;
    padding-bottom: 24px;
    margin-bottom: 32px;
  }
  .bars {
    height: 160px;
    display: flex;
    align-items: flex-end;
    gap: 2px;
    border-bottom: 1px solid var(--line);
  }
  .col {
    position: relative;
    flex: 1;
    height: 100%;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .bar {
    position: relative;
    width: 100%;
    max-width: 22px;
    min-height: 2px;
    border-radius: 4px 4px 0 0;
    background: color-mix(in srgb, var(--accent) 55%, transparent);
  }
  .bar.peak,
  .col:hover .bar {
    background: var(--accent);
  }
  .tip {
    position: absolute;
    bottom: calc(100% + 6px);
    left: 50%;
    transform: translateX(-50%);
    background: var(--play-bg);
    color: var(--play-fg);
    padding: 6px 10px;
    border-radius: 6px;
    font-size: 12px;
    white-space: nowrap;
    pointer-events: none;
    z-index: 2;
  }
  .axis {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 20px;
  }
  .axis span {
    position: absolute;
    transform: translateX(-50%);
    font-size: 11.5px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 1100px) {
    .tiles {
      grid-template-columns: repeat(3, 1fr);
    }
    .tile.hero {
      grid-column: span 3;
    }
    .cols {
      grid-template-columns: 1fr;
    }
  }
</style>
