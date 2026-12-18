<script lang="ts">
  import { t } from "./i18n.svelte";
  import type { Snippet } from "svelte";
  import { fmtLong, type Track } from "./api";
  import { player } from "./player.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  let {
    kind,
    title,
    cover,
    tracks,
    round = false,
    meta,
    titleSlot,
    actions,
  }: {
    kind: string;
    title: string;
    cover: string | null;
    tracks: Track[];
    round?: boolean;
    meta?: Snippet;
    titleSlot?: Snippet;
    actions?: Snippet;
  } = $props();

  const total = $derived(tracks.reduce((s, t) => s + t.duration, 0));
  const playingThis = $derived(player.playing && !!player.current && tracks.some((t) => t.id === player.current!.id));
</script>

<header class="hero">
  <Cover src={cover} size={200} {round} radius={8} />
  <div class="info">
    <span class="kind">{kind}</span>
    {#if titleSlot}{@render titleSlot()}{:else}<h1>{title}</h1>{/if}
    <div class="meta">
      {#if meta}{@render meta()}{/if}
      <span>{t("count.songs", { n: tracks.length })}, {fmtLong(total)}</span>
    </div>
  </div>
</header>

<div class="actions">
  <button class="play-btn big" disabled={!tracks.length} onclick={() => (playingThis ? player.toggle() : player.playList(tracks))} aria-label={t("player.play")}>
    <Icon name={playingThis ? "pause" : "play"} size={24} />
  </button>
  <button class="icon-btn lg" disabled={!tracks.length} onclick={() => player.shufflePlay(tracks)} title={t("player.shufflePlay")}>
    <Icon name="shuffle" size={24} />
  </button>
  {#if actions}{@render actions()}{/if}
</div>

<style>
  .hero {
    display: flex;
    align-items: flex-end;
    gap: 28px;
    padding: 20px 0 24px;
  }
  .hero > :global(.cover) {
    box-shadow: var(--shadow);
  }
  .info {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .kind {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-2);
  }
  .info :global(h1) {
    font-size: clamp(32px, 5vw, 64px);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.02em;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    padding-bottom: 4px;
  }
  .meta {
    display: flex;
    gap: 6px;
    font-size: 13.5px;
    color: var(--text-2);
    flex-wrap: wrap;
  }
  .meta :global(b) {
    color: var(--text);
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 4px 0 20px;
  }
  .play-btn.big {
    width: 56px;
    height: 56px;
  }
  .play-btn:disabled {
    opacity: 0.4;
  }
  .icon-btn.lg {
    width: 44px;
    height: 44px;
  }
</style>
