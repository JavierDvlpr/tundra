<script lang="ts">
  import { t as tr } from "./i18n.svelte";
  import { fileUrl } from "./api";
  import { player } from "./player.svelte";
  import { themes } from "./themes.svelte";
  import { exitMini } from "./miniwindow";
  import { backdropFor, coverHsl } from "./covercolor";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  const t = $derived(player.current);
  let hsl = $state<[number, number, number] | null>(null);
  $effect(() => {
    const src = t?.cover;
    hsl = null;
    if (src) coverHsl(fileUrl(src)).then((c) => (hsl = c));
  });
  const pct = $derived(player.duration ? (player.time / player.duration) * 100 : 0);

  function seek(e: MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    player.seek(((e.clientX - r.left) / r.width) * player.duration);
  }
</script>

<div class="mini" style="--mini-bg: {backdropFor(hsl, themes.active.dark)}" data-tauri-drag-region>
  <div class="cover" data-tauri-drag-region>
    <Cover src={t?.cover ?? null} size={80} radius={6} />
  </div>
  <div class="body" data-tauri-drag-region>
    <div class="txt" data-tauri-drag-region>
      <strong data-tauri-drag-region>{t?.title ?? "Tundra"}</strong>
      <span data-tauri-drag-region>{t?.artist ?? ""}</span>
    </div>
    <div class="controls">
      <button class="icon-btn" onclick={() => player.prev()} disabled={!t} title={tr("player.prev")}><Icon name="prev" size={18} /></button>
      <button class="play-btn small" onclick={() => player.toggle()} disabled={!t} title={tr("player.playPause")}>
        <Icon name={player.playing ? "pause" : "play"} size={16} />
      </button>
      <button class="icon-btn" onclick={() => player.next()} disabled={!t} title={tr("player.next")}><Icon name="next" size={18} /></button>
      <button class="icon-btn expand" onclick={exitMini} title={tr("mini.exit")}><Icon name="expand" size={16} /></button>
    </div>
  </div>
  <button class="bar" onclick={seek} aria-label={tr("player.seek")}><span style="width: {pct}%"></span></button>
</div>

<style>
  .mini {
    position: relative;
    height: 100vh;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 0 14px;
    background: var(--mini-bg);
    transition: background 0.6s;
    user-select: none;
    overflow: hidden;
  }
  .cover {
    flex: none;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
    border-radius: 6px;
  }
  .body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .txt {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  strong,
  span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  strong {
    font-size: 14px;
  }
  span {
    font-size: 12px;
    color: var(--text-2);
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .expand {
    margin-left: auto;
  }
  .bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 4px;
    background: color-mix(in srgb, var(--text) 15%, transparent);
    padding: 0;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--text);
  }
</style>
