<script lang="ts">
  import { t as tr } from "../i18n.svelte";
  import { fmtTime } from "../api";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";
  import VSlider from "../controls/VSlider.svelte";
  import { mixer, type Deck } from "./engine.svelte";
  import { HOT_COLORS } from "./colors";
  import Overview from "./Overview.svelte";
  import { compatible, keyName } from "./keys";

  let { deck }: { deck: Deck } = $props();
  const other = $derived(mixer.other(deck));
  const t = $derived(deck.track);
  const live = $derived(deck.liveBpm);
  const LOOPS = [1, 2, 4, 8, 16];
  const RANGES = [8, 16, 50];

  // Barra de beats (1-2-3-4) del compás actual
  const beatInBar = $derived(
    deck.bpm ? ((Math.floor((deck.position - deck.grid) / (60 / deck.bpm)) % 4) + 4) % 4 : -1,
  );
  const synced = $derived(
    !!(live && other.liveBpm && Math.abs(live - other.liveBpm) < 0.05),
  );
</script>

<section class="deck" class:right={deck.id === "B"}>
  <header>
    <span class="badge">{deck.id}</span>
    {#if t}
      <Cover src={t.cover} size={44} radius={4} />
      <div class="txt">
        <span class="title">{t.title}</span>
        <span class="artist">{t.artist}</span>
      </div>
    {:else}
      <div class="txt"><span class="artist">{tr("dj.loadHint")}</span></div>
    {/if}
    <div class="bpm key" class:match={compatible(deck.key, other.key)} title={deck.key ? `${keyName(deck.key)} · ${compatible(deck.key, other.key) ? tr("dj.keyMatch") : tr("dj.keyTitle")}` : tr("dj.keyTitle")}>
      <b>{deck.key ?? "—"}</b>
      <span>{deck.key ? keyName(deck.key) : tr("dj.key")}</span>
    </div>
    <div class="bpm">
      <b>{live ? live.toFixed(1) : "—"}</b>
      <span>BPM</span>
    </div>
  </header>

  <div class="times">
    <span>{fmtTime(deck.position)}</span>
    <span class="beats">
      {#each [0, 1, 2, 3] as i}<i class:on={beatInBar === i}></i>{/each}
    </span>
    <span>-{fmtTime(Math.max(0, deck.duration - deck.position))}</span>
  </div>

  <Overview {deck} />
  {#if deck.error}<p class="err">{deck.error}</p>{/if}

  <div class="body">
    <div class="main">
      <div class="row">
        <span class="lbl">{tr("dj.hotcues")}</span>
        <div class="hot">
          {#each deck.hot as h, i}
            <button
              class:set={h != null}
              style:--c={HOT_COLORS[i]}
              disabled={!deck.waves}
              onclick={() => deck.hotCue(i)}
              oncontextmenu={(e) => {
                e.preventDefault();
                deck.clearHotCue(i);
              }}
              title={h == null ? tr("dj.hotSet") : tr("dj.hotJump", { time: fmtTime(h) })}>{i + 1}</button>
          {/each}
        </div>
      </div>
      <div class="row">
        <span class="lbl">{tr("dj.loop")}</span>
        <div class="loops">
          {#each LOOPS as n}
            <button class:on={deck.loop?.beats === n} disabled={!deck.waves} onclick={() => deck.autoLoop(n)}>{n}</button>
          {/each}
        </div>
      </div>

      <div class="extras">
        <button class:on={deck.keylock} onclick={() => deck.setKeylock(!deck.keylock)} title={tr("dj.keylockTitle")}>
          <Icon name="key" size={13} /> {tr("dj.keylock")}
        </button>
        <button class:on={deck.pfl} onclick={() => deck.setPfl(!deck.pfl)} title={tr("dj.pflTitle")}>
          <Icon name="headphones" size={13} /> {tr("dj.pfl")}
        </button>
      </div>

      <div class="transport">
        <button class="cue" disabled={!deck.waves} onclick={() => deck.cuePress()} title={tr("dj.cueTitle")}>CUE</button>
        <button class="play" disabled={!deck.waves} onclick={() => deck.toggle()} aria-label={tr("player.playPause")}>
          <Icon name={deck.playing ? "pause" : "play"} size={22} />
        </button>
        <button class="sync" class:on={synced} disabled={!deck.bpm || !other.bpm} onclick={() => deck.syncTo(other)} title={tr("dj.syncTitle")}>SYNC</button>
      </div>
    </div>

    <div class="pitch">
      <span class="pv">{deck.pitch > 0 ? "+" : ""}{deck.pitch.toFixed(2)}%</span>
      <VSlider value={deck.pitch} min={-deck.range} max={deck.range} def={0} height={128} bipolar onchange={(v) => deck.setPitch(v)} />
      <div class="ranges">
        {#each RANGES as r}
          <button class:on={deck.range === r} onclick={() => deck.setRange(r)}>±{r}</button>
        {/each}
      </div>
      <div class="nudge">
        <button
          title={tr("dj.slower")}
          onpointerdown={() => deck.setNudge(-0.04)}
          onpointerup={() => deck.setNudge(0)}
          onpointerleave={() => deck.setNudge(0)}><Icon name="left" size={14} /></button>
        <button
          title={tr("dj.faster")}
          onpointerdown={() => deck.setNudge(0.04)}
          onpointerup={() => deck.setNudge(0)}
          onpointerleave={() => deck.setNudge(0)}><Icon name="right" size={14} /></button>
      </div>
    </div>
  </div>
</section>

<style>
  .deck {
    background: var(--surface);
    border-radius: var(--radius);
    padding: 12px 14px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  header {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  .badge {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    display: grid;
    place-items: center;
    background: var(--play-bg);
    color: var(--play-fg);
    font-weight: 800;
    font-size: 13px;
    flex-shrink: 0;
  }
  .txt {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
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
  .bpm {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    line-height: 1.1;
  }
  .key b {
    font-size: 17px;
  }
  .key.match b {
    color: var(--accent);
  }
  .extras {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .extras button {
    height: 28px;
    border-radius: 6px;
    background: var(--hover);
    font-weight: 700;
    font-size: 11.5px;
    color: var(--text-2);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  .extras button:hover {
    background: var(--active);
    color: var(--text);
  }
  .extras button.on {
    background: var(--accent);
    color: var(--bg);
  }
  .bpm b {
    font-size: 22px;
    font-variant-numeric: tabular-nums;
  }
  .bpm span {
    font-size: 10px;
    color: var(--muted);
    font-weight: 700;
    letter-spacing: 0.08em;
  }
  .times {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
  }
  .beats {
    display: flex;
    gap: 4px;
  }
  .beats i {
    width: 18px;
    height: 4px;
    border-radius: 2px;
    background: var(--line);
  }
  .beats i.on {
    background: var(--accent);
  }
  .err {
    color: #d26a6a;
    font-size: 12px;
    margin: 0;
  }
  .body {
    display: flex;
    gap: 14px;
  }
  .right .body {
    flex-direction: row-reverse;
  }
  .main {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .row {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .lbl {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .hot,
  .loops {
    display: grid;
    gap: 6px;
  }
  .hot {
    grid-template-columns: repeat(4, 1fr);
  }
  .loops {
    grid-template-columns: repeat(5, 1fr);
  }
  .hot button,
  .loops button {
    height: 30px;
    border-radius: 6px;
    background: var(--hover);
    font-weight: 700;
    font-size: 12.5px;
    color: var(--text-2);
  }
  .hot button:hover,
  .loops button:hover {
    background: var(--active);
    color: var(--text);
  }
  .hot button.set {
    background: var(--c);
    color: #fff;
  }
  .loops button.on {
    background: var(--accent);
    color: var(--surface);
  }
  button:disabled {
    opacity: 0.4;
    pointer-events: none;
  }
  .transport {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 4px;
  }
  .cue,
  .sync {
    height: 40px;
    padding: 0 14px;
    border-radius: 20px;
    border: 1.5px solid var(--line);
    font-weight: 800;
    font-size: 12px;
    letter-spacing: 0.06em;
  }
  .cue {
    border-color: var(--deck-cue, #f2b45a);
    color: var(--deck-cue, #f2b45a);
  }
  .sync.on {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--surface);
  }
  .play {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: var(--play-bg);
    color: var(--play-fg);
    display: grid;
    place-items: center;
  }
  .pitch {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    width: 64px;
  }
  .pv {
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    color: var(--text-2);
  }
  .ranges {
    display: flex;
    gap: 2px;
  }
  .ranges button {
    font-size: 9.5px;
    padding: 2px 3px;
    border-radius: 3px;
    color: var(--muted);
  }
  .ranges button.on {
    color: var(--text);
    background: var(--hover);
    font-weight: 700;
  }
  .nudge {
    display: flex;
    gap: 4px;
  }
  .nudge button {
    width: 28px;
    height: 24px;
    border-radius: 4px;
    background: var(--hover);
    display: grid;
    place-items: center;
  }
  .nudge button:active {
    background: var(--accent);
    color: var(--surface);
  }
</style>
