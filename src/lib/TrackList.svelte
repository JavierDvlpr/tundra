<script lang="ts">
  import Heart from "./Heart.svelte";
  import { t as tr } from "./i18n.svelte";
  import { fmtTime, type Track } from "./api";
  import { albumKey } from "./library.svelte";
  import { player } from "./player.svelte";
  import { menu, nav } from "./nav.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  let {
    tracks,
    showCover = true,
    showAlbum = true,
    useTrackNo = false,
    playlistId,
  }: {
    tracks: Track[];
    showCover?: boolean;
    showAlbum?: boolean;
    useTrackNo?: boolean;
    playlistId?: number;
  } = $props();

  let selected = $state<number | null>(null);

  function play(i: number) {
    player.playList(tracks, i);
  }
</script>

<div class="list" class:no-album={!showAlbum}>
  <div class="row head">
    <span class="num">#</span>
    <span>{tr("list.title")}</span>
    {#if showAlbum}<span>{tr("list.album")}</span>{/if}
    <span class="dur"><Icon name="clock" size={16} /></span>
  </div>
  {#each tracks as t, i (playlistId ? `${i}-${t.id}` : t.id)}
    {@const current = player.isCurrent(t)}
    <div
      class="row"
      class:current
      class:selected={selected === i}
      role="button"
      tabindex="-1"
      onclick={() => (selected = i)}
      ondblclick={() => play(i)}
      oncontextmenu={(e) => {
        selected = i;
        menu.open(e, [t], playlistId != null ? { id: playlistId, index: i } : undefined);
      }}
    >
      <span class="num">
        <span class="n">
          {#if current && player.playing}
            <span class="eq"><i></i><i></i><i></i></span>
          {:else}
            {useTrackNo ? (t.trackNo ?? i + 1) : i + 1}
          {/if}
        </span>
        <button class="p" onclick={(e) => { e.stopPropagation(); current ? player.toggle() : play(i); }} aria-label={tr("player.play")}>
          <Icon name={current && player.playing ? "pause" : "play"} size={14} />
        </button>
      </span>
      <span class="title">
        {#if showCover}<Cover src={t.cover} size={40} radius={4} />{/if}
        <span class="txt">
          <span class="t">{t.title}</span>
          <span class="a link" role="link" tabindex="-1" onclick={(e) => { e.stopPropagation(); nav.go({ name: "artist", artist: t.albumArtist }); }} onkeydown={() => {}}>{t.artist}</span>
        </span>
      </span>
      {#if showAlbum}
        <span class="album"><span class="link" role="link" tabindex="-1" onclick={(e) => { e.stopPropagation(); nav.go({ name: "album", key: albumKey(t) }); }} onkeydown={() => {}}>{t.album}</span></span>
      {/if}
      <span class="dur"><Heart id={t.id} size={16} always={false} /><span class="time">{fmtTime(t.duration)}</span></span>
    </div>
  {/each}
</div>

<style>
  .list {
    --cols: 44px minmax(200px, 5fr) minmax(140px, 3fr) 100px;
  }
  .list.no-album {
    --cols: 44px 1fr 100px;
  }
  .row {
    display: grid;
    grid-template-columns: var(--cols);
    align-items: center;
    gap: 14px;
    padding: 0 14px;
    height: var(--row-height, 56px);
    border-radius: 6px;
    color: var(--text-2);
    content-visibility: auto;
    contain-intrinsic-size: auto var(--row-height, 56px);
  }
  .row.head {
    height: 36px;
    font-size: 12px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    border-bottom: 1px solid var(--line);
    border-radius: 0;
    margin-bottom: 8px;
    position: sticky;
    top: 56px;
    background: var(--surface);
    z-index: 1;
  }
  .row:not(.head):hover {
    background: var(--hover);
  }
  .row.selected {
    background: var(--active) !important;
  }
  .num {
    text-align: right;
    font-variant-numeric: tabular-nums;
    position: relative;
    display: grid;
    justify-items: end;
  }
  .num .p {
    display: none;
    color: var(--text);
  }
  .row:not(.head):hover .num .n {
    display: none;
  }
  .row:not(.head):hover .num .p {
    display: block;
  }
  .title {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .txt {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .t {
    color: var(--text);
    font-size: 15px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .a,
  .album {
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .a:hover,
  .album .link:hover {
    color: var(--text);
  }
  .current .t,
  .current .n {
    color: var(--accent-strong);
    font-weight: 600;
  }
  .dur {
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-size: 13px;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 10px;
  }
  .time {
    min-width: 34px;
    text-align: right;
  }
  .eq {
    display: inline-flex;
    gap: 2px;
    align-items: flex-end;
    height: 14px;
  }
  .eq i {
    width: 3px;
    background: var(--accent-strong);
    border-radius: 1px;
    animation: eq 0.9s ease-in-out infinite;
  }
  .eq i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .eq i:nth-child(3) {
    animation-delay: -0.6s;
  }
  @keyframes eq {
    0%, 100% { height: 4px; }
    50% { height: 14px; }
  }
</style>
