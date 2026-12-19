<script lang="ts">
  import { t as tr } from "./i18n.svelte";
  import { fmtTime } from "./api";
  import { albumKey } from "./library.svelte";
  import { player } from "./player.svelte";
  import { nav } from "./nav.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  import Slider from "./Slider.svelte";
  import EqPopover from "./EqPopover.svelte";
  import { ui } from "./ui.svelte";
  import Heart from "./Heart.svelte";
  import SleepButton from "./SleepButton.svelte";
  import { enterMini } from "./miniwindow";

  let { queueOpen = $bindable(false) }: { queueOpen?: boolean } = $props();
  let scrub = $state<number | null>(null);
  let eqOpen = $state(false);
  const eqOn = $derived(player.eq.bass !== 0 || player.eq.mid !== 0 || player.eq.treble !== 0);
  const t = $derived(player.current);
  const volIcon = $derived(player.muted || player.volume === 0 ? "mute" : player.volume < 0.5 ? "volume-low" : "volume");
</script>

<footer class="bar">
  <div class="now">
    {#if t}
      <button class="cover-btn" onclick={() => (ui.nowPlaying = true)} aria-label={tr("np.open")} title={tr("np.open")}>
        <Cover src={t.cover} size={56} radius={6} />
        <span class="up"><Icon name="expand" size={14} /></span>
      </button>
      <div class="txt">
        <span class="title link" role="link" tabindex="-1" onclick={() => nav.go({ name: "album", key: albumKey(t) })} onkeydown={() => {}}>{t.title}</span>
        <span class="artist link" role="link" tabindex="-1" onclick={() => nav.go({ name: "artist", artist: t.albumArtist })} onkeydown={() => {}}>{t.artist}</span>
      </div>
      <Heart id={t.id} size={18} />
    {/if}
  </div>

  <div class="center">
    <div class="controls">
      <button class="icon-btn" class:on={player.shuffle} onclick={() => player.toggleShuffle()} title={tr("player.shuffle")}>
        <Icon name="shuffle" size={18} />
        {#if player.shuffle}<span class="dot"></span>{/if}
      </button>
      <button class="icon-btn" onclick={() => player.prev()} disabled={!t} title={tr("player.prev")}>
        <Icon name="prev" size={20} />
      </button>
      <button class="play-btn small" onclick={() => player.toggle()} disabled={!t} title={tr("player.playPause")}>
        <Icon name={player.playing ? "pause" : "play"} size={18} />
      </button>
      <button class="icon-btn" onclick={() => player.next()} disabled={!t} title={tr("player.next")}>
        <Icon name="next" size={20} />
      </button>
      <button class="icon-btn" class:on={player.repeat !== "off"} onclick={() => player.cycleRepeat()} title={tr("player.repeat")}>
        <Icon name={player.repeat === "one" ? "repeat-one" : "repeat"} size={18} />
        {#if player.repeat !== "off"}<span class="dot"></span>{/if}
      </button>
    </div>
    <div class="progress">
      <span class="time">{fmtTime(scrub ?? player.time)}</span>
      <Slider
        value={player.time}
        max={player.duration || 1}
        oninput={(v) => (scrub = v)}
        onchange={(v) => {
          scrub = null;
          player.seek(v);
        }}
      />
      <span class="time">{fmtTime(player.duration)}</span>
    </div>
  </div>

  <div class="right">
    <SleepButton />
    <button class="icon-btn" class:on={ui.lyrics} onclick={() => (ui.lyrics = !ui.lyrics)} disabled={!t} title={tr("player.lyrics")}>
      <Icon name="lyrics" size={18} />
    </button>
    <button class="icon-btn eq-toggle" class:on={eqOpen || eqOn} onclick={() => (eqOpen = !eqOpen)} title={tr("player.eq")}>
      <Icon name="sliders" size={18} />
    </button>
    <button class="icon-btn" class:on={queueOpen} onclick={() => (queueOpen = !queueOpen)} title={tr("player.queue")}>
      <Icon name="queue" size={18} />
    </button>
    <button class="icon-btn" onclick={() => player.toggleMute()} title={tr("player.mute")}>
      <Icon name={volIcon} size={18} />
    </button>
    <div class="vol">
      <Slider value={player.muted ? 0 : player.volume} oninput={(v) => player.setVolume(v)} onchange={(v) => player.setVolume(v)} />
    </div>
    <button class="icon-btn" class:on={ui.nowPlaying} onclick={() => (ui.nowPlaying = true)} disabled={!t} title={tr("np.open")}>
      <Icon name="expand" size={18} />
    </button>
    <button class="icon-btn" onclick={enterMini} title={tr("player.mini")}>
      <Icon name="mini" size={18} />
    </button>
  </div>
</footer>
<EqPopover bind:open={eqOpen} />

<style>
  .bar {
    height: 84px;
    display: grid;
    grid-template-columns: minmax(180px, 1fr) minmax(320px, 1.5fr) minmax(180px, 1fr);
    align-items: center;
    padding: 0 16px;
    gap: 16px;
  }
  .cover-btn {
    position: relative;
    flex: none;
  }
  .cover-btn .up {
    position: absolute;
    top: 3px;
    right: 3px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.6);
    color: #fff;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .cover-btn:hover .up {
    opacity: 1;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .txt {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }
  .title {
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .artist {
    font-size: 12.5px;
    color: var(--text-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .controls .icon-btn {
    position: relative;
  }
  .dot {
    position: absolute;
    bottom: 1px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--accent-strong);
  }
  .play-btn.small {
    width: 36px;
    height: 36px;
  }
  .play-btn:disabled {
    opacity: 0.4;
  }
  .progress {
    width: 100%;
    max-width: 620px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .time {
    font-size: 11.5px;
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
    min-width: 38px;
    text-align: center;
  }
  .right {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 6px;
  }
  .vol {
    width: 110px;
    display: flex;
  }
</style>
