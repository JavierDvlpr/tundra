<script lang="ts">
  import { t } from "./i18n.svelte";
  import type { Track } from "./api";
  import { player } from "./player.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  let {
    cover,
    title,
    subtitle,
    tracks,
    round = false,
    onopen,
  }: { cover: string | null; title: string; subtitle: string; tracks: Track[]; round?: boolean; onopen: () => void } = $props();
</script>

<div class="card" role="button" tabindex="-1" onclick={onopen} onkeydown={(e) => e.key === "Enter" && onopen()}>
  <div class="art">
    <Cover src={cover} size="100%" {round} radius={6} />
    <button class="play-btn" onclick={(e) => { e.stopPropagation(); player.playList(tracks); }} aria-label={t("player.play")}>
      <Icon name="play" size={20} />
    </button>
  </div>
  <div class="t">{title}</div>
  <div class="s">{subtitle}</div>
</div>

<style>
  .card {
    padding: 12px;
    border-radius: 8px;
    cursor: pointer;
    min-width: 0;
    transition: background 0.15s;
  }
  .card:hover {
    background: var(--hover);
  }
  .art {
    position: relative;
    aspect-ratio: 1;
    margin-bottom: 10px;
    box-shadow: 0 4px 14px rgba(35, 38, 45, 0.12);
    border-radius: 6px;
  }
  .art :global(.cover) {
    aspect-ratio: 1;
  }
  .play-btn {
    position: absolute;
    right: 8px;
    bottom: 8px;
    opacity: 0;
    transform: translateY(6px);
    transition: opacity 0.18s, transform 0.18s;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  }
  .card:hover .play-btn {
    opacity: 1;
    transform: translateY(0);
  }
  .t {
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .s {
    font-size: 13px;
    color: var(--text-2);
    margin-top: 3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
