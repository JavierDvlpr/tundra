<script lang="ts">
  import { t } from "./lib/i18n.svelte";
  import { onMount } from "svelte";
  import { library } from "./lib/library.svelte";
  import { player } from "./lib/player.svelte";
  import { nav } from "./lib/nav.svelte";
  import Sidebar from "./lib/Sidebar.svelte";
  import PlayerBar from "./lib/PlayerBar.svelte";
  import QueuePanel from "./lib/QueuePanel.svelte";
  import ContextMenu from "./lib/ContextMenu.svelte";
  import Icon from "./lib/Icon.svelte";
  import Setup from "./lib/views/Setup.svelte";
  import Home from "./lib/views/Home.svelte";
  import Songs from "./lib/views/Songs.svelte";
  import Albums from "./lib/views/Albums.svelte";
  import Genres from "./lib/views/Genres.svelte";
  import Artists from "./lib/views/Artists.svelte";
  import AlbumView from "./lib/views/AlbumView.svelte";
  import ArtistView from "./lib/views/ArtistView.svelte";
  import PlaylistView from "./lib/views/PlaylistView.svelte";
  import SearchView from "./lib/views/SearchView.svelte";
  import DjView from "./lib/dj/DjView.svelte";
  import { DEMO } from "./lib/demo";
  import { prefs } from "./lib/prefs.svelte";
  import { themes } from "./lib/themes.svelte";
  import { i18n, type Lang } from "./lib/i18n.svelte";
  import { mixer } from "./lib/dj/engine.svelte";
  import { ui } from "./lib/ui.svelte";
  import { stats } from "./lib/stats.svelte";
  import { likes } from "./lib/likes.svelte";
  import { outputEq } from "./lib/audio/outputs.svelte";
  import { lastfm } from "./lib/lastfm.svelte";
  import { updates } from "./lib/updates.svelte";
  import { integrations } from "./lib/integrations.svelte";
  import { enterMini, exitMini } from "./lib/miniwindow";
  import MiniPlayer from "./lib/MiniPlayer.svelte";
  import WindowBar from "./lib/WindowBar.svelte";
  import { session } from "./lib/lyrics/session.svelte";
  import { onDestroy } from "svelte";
  onDestroy(session.connect());
  import LyricsView from "./lib/views/LyricsView.svelte";
  import NowPlaying from "./lib/views/NowPlaying.svelte";
  import DupesView from "./lib/views/DupesView.svelte";
  import PartyView from "./lib/views/PartyView.svelte";
  import ImportDialog from "./lib/ImportDialog.svelte";
  import StatsView from "./lib/views/StatsView.svelte";
  import Design from "./lib/Design.svelte";
  import Appearance from "./lib/ThemePicker.svelte";
  import SettingsView from "./lib/views/SettingsView.svelte";
  import SmartView from "./lib/views/SmartView.svelte";
  import TagEditor from "./lib/TagEditor.svelte";
  import CoverSearch from "./lib/CoverSearch.svelte";

  let queueOpen = $state(false);
  let search: HTMLInputElement | undefined = $state();
  let restored = false;

  onMount(async () => {
    if (DEMO) {
      const q = new URLSearchParams(location.search);
      if (q.get("theme")) themes.set(q.get("theme")!);
      if (q.get("lang")) i18n.set(q.get("lang") as Lang);
      if (q.get("guide") === "0") localStorage.setItem("tundra.djGuideSeen", "1");
    }
    await library.init();
    stats.load();
    likes.load();
    outputEq.start();
    lastfm.start();
    updates.start();
    integrations.start();
    if (DEMO) {
      const q = new URLSearchParams(location.search);
      const route = q.get("route");
      if (route === "album") nav.go({ name: "album", key: library.albums[1].key });
      else if (route === "artist") nav.go({ name: "artist", artist: "Neon Atlas" });
      else if (route === "playlist") nav.go({ name: "playlist", id: 2 });
      else if (route === "smart") nav.go({ name: "smart", id: q.get("smart") ?? "top" });
      else if (route) nav.go({ name: route } as never);
      if (route === "party") {
        prefs.remote = true;
        prefs.party = true;
        const now = Date.now();
        integrations.partyLog = [library.tracks[12], library.tracks[30], library.tracks[5]].map((track, i) => ({ track, at: now - i * 240000 }));
        player.addToQueue(integrations.partyLog.map((x) => x.track));
      }
      if (q.get("queue")) queueOpen = true;
      const tr = library.tracks;
      if (q.get("play")) player.preview(library.albums[1].tracks, 1, 74);
      if (q.get("lyrics")) {
        const al = library.albums.find((a) => a.title === "Casa de Luz")!;
        player.preview(al.tracks, 1, 24);
        ui.lyrics = true;
      }
      if (q.get("mini")) {
        player.preview(library.albums[1].tracks, 1, 74);
        ui.mini = true;
      }
      if (q.get("edit")) ui.editing = library.albums[2].tracks;
      if (q.get("import")) ui.importing = true;
      if (q.get("np")) {
        player.preview(library.albums[1].tracks, 0, 96);
        ui.nowPlaying = true;
      }
      if (q.get("dyn")) prefs.dynamicColors = true;
      if (q.get("decks")) {
        await Promise.all([mixer.a.load(tr[6]), mixer.b.load(tr[40])]);
        mixer.a.seek(31.2);
        mixer.b.seek(12.6);
        mixer.a.autoLoop(4);
        mixer.a.clearHotCue(0);
        mixer.a.hotCue(0);
        mixer.a.seek(31.2);
        mixer.setCrossfader(-0.35);
        mixer.b.setEq("low", -14);
        mixer.a.setFilter(-0.25);
      }
    }
  });


  // Cuando la biblioteca carga por primera vez, recupera la cola de la última sesión.
  $effect(() => {
    if (!restored && library.ready && library.tracks.length) {
      restored = true;
      player.restore();
    }
  });

  function onKey(e: KeyboardEvent) {
    if (ui.mini) {
      if (e.code === "Space") {
        e.preventDefault();
        player.toggle();
      } else if (e.key === "Escape") exitMini();
      return;
    }
    if (nav.route.name === "dj" && !nav.query) return; // el modo DJ tiene sus propios atajos
    if (ui.editing || ui.coverFor || ui.nowPlaying || ui.importing) return;
    const el = e.target as HTMLElement | null;
    const typing = !!el && (el.tagName === "SELECT" || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    if (e.ctrlKey && e.key.toLowerCase() === "f") {
      e.preventDefault();
      search?.focus();
    } else if (typing) {
      if (e.key === "Escape") {
        nav.query = "";
        search?.blur();
      }
    } else if (e.code === "Space") {
      e.preventDefault();
      player.toggle();
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      ui.lyrics = !ui.lyrics;
    } else if (!e.ctrlKey && !e.altKey && e.key.toLowerCase() === "f" && player.current) {
      ui.nowPlaying = true;
    } else if (e.ctrlKey && e.key.toLowerCase() === "m") {
      e.preventDefault();
      enterMini();
    } else if (e.ctrlKey && e.key === "ArrowRight") {
      player.next();
    } else if (e.ctrlKey && e.key === "ArrowLeft") {
      player.prev();
    } else if (e.altKey && e.key === "ArrowLeft") {
      nav.goBack();
    } else if (e.altKey && e.key === "ArrowRight") {
      nav.goForward();
    }
  }
</script>

<svelte:window onkeydown={onKey} onmouseup={(e) => { if (e.button === 3) nav.goBack(); if (e.button === 4) nav.goForward(); }} />
<svelte:document oncontextmenu={(e) => e.preventDefault()} />

{#if !ui.mini}<WindowBar />{/if}
{#if !library.ready}
  <div class="loading"><Icon name="logo" size={40} /></div>
{:else if !library.musicDir}
  <Setup />
{:else if ui.mini}
  <MiniPlayer />
{:else if nav.route.name === "dj" && !nav.query}
  <DjView />
{:else}
  <div class="app">
    <div class="top">
      <Sidebar />
      <main class="main">
        {#if ui.lyrics}<LyricsView />{/if}
        <div class="main-scroll">
          <div class="topbar">
            <div class="navbtns">
              <button class="icon-btn" disabled={!nav.canBack} onclick={() => nav.goBack()} title={t("nav.back")}><Icon name="left" size={18} /></button>
              <button class="icon-btn" disabled={!nav.canFwd} onclick={() => nav.goForward()} title={t("nav.forward")}><Icon name="right" size={18} /></button>
            </div>
            <label class="search">
              <Icon name="search" size={17} />
              <input bind:this={search} bind:value={nav.query} placeholder={t("search.placeholder")} spellcheck="false" />
              {#if nav.query}
                <button class="clear" onclick={() => (nav.query = "")} aria-label={t("search.clear")}><Icon name="x" size={15} /></button>
              {/if}
            </label>
            <div class="status">
              {#if library.scanning && library.progress.total}
                {t("status.scanning", { done: library.progress.done, total: library.progress.total })}
              {:else if library.error}
                <span title={library.error}>{t("status.error")}</span>
              {:else if library.tracks.length}
                {t("count.songs", { n: library.tracks.length })}
              {/if}
            </div>
          </div>

          {#if nav.query.trim()}
            <SearchView query={nav.query} />
          {:else if nav.route.name === "home"}
            <Home />
          {:else if nav.route.name === "songs"}
            <Songs />
          {:else if nav.route.name === "albums"}
            <Albums />
          {:else if nav.route.name === "artists"}
            <Artists />
          {:else if nav.route.name === "genres"}
            {#key nav.route.genre}<Genres genre={nav.route.genre}/>{/key}
          {:else if nav.route.name === "album"}
            {#key nav.route.key}<AlbumView key={nav.route.key} />{/key}
          {:else if nav.route.name === "artist"}
            {#key nav.route.artist}<ArtistView artist={nav.route.artist} />{/key}
          {:else if nav.route.name === "playlist"}
            {#key nav.route.id}<PlaylistView id={nav.route.id} />{/key}
          {:else if nav.route.name === "smart"}
            {#key nav.route.id}<SmartView id={nav.route.id} />{/key}
          {:else if nav.route.name === "stats"}
            <StatsView />
          {:else if nav.route.name === "party"}
            <PartyView />
          {:else if nav.route.name === "dupes"}
            <DupesView />
          {:else if nav.route.name === "settings"}
            <SettingsView />
          {:else if nav.route.name === "appearance"}
            <Appearance />
          {:else if nav.route.name === "studio"}
            <Design />
          {/if}
        </div>
      </main>
      {#if queueOpen}<QueuePanel bind:open={queueOpen} />{/if}
    </div>
    <PlayerBar bind:queueOpen />
  </div>
  <ContextMenu />
  {#if ui.nowPlaying}<NowPlaying />{/if}
  {#if ui.importing}<ImportDialog />{/if}
  {#if ui.editing}{#key ui.editing}<TagEditor tracks={ui.editing} />{/key}{/if}
  {#if ui.coverFor}{#key ui.coverFor}<CoverSearch tracks={ui.coverFor} />{/key}{/if}
  {#if player.toast}<div class="toast">{player.toast}</div>{/if}
{/if}

<style>
  .loading {
    height: 100%;
    display: grid;
    place-items: center;
    color: var(--muted);
  }
  .app {
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .top {
    flex: 1;
    display: flex;
    gap: 8px;
    padding: 8px;
    min-height: 0;
  }
  .main {
    position: relative;
    flex: 1;
    min-width: 0;
    background: var(--surface);
    border-radius: var(--radius);
    overflow: hidden;
  }
  .main:has(> :global(.lyrics.compact)) {display:flex;flex-direction:row-reverse}
  .main:has(> :global(.lyrics.compact)) .main-scroll {flex:1;min-width:0}
  .main-scroll {
    height: 100%;
    overflow-y: auto;
  }
  .topbar {
    position: sticky;
    top: 0;
    z-index: 5;
    height: 56px;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 0 20px;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    backdrop-filter: blur(12px);
  }
  .navbtns {
    display: flex;
    gap: 4px;
  }
  .search {
    flex: 0 1 380px;
    display: flex;
    align-items: center;
    gap: 10px;
    height: 38px;
    padding: 0 12px 0 14px;
    border-radius: 19px;
    background: var(--hover);
    border: 1px solid transparent;
    color: var(--text-2);
    transition: border-color 0.15s, background 0.15s;
  }
  .search:focus-within {
    border-color: var(--accent);
    background: var(--surface-2);
  }
  .search input {
    flex: 1;
    border: 0;
    background: none;
    outline: none;
    font-size: 14px;
    color: var(--text);
    min-width: 0;
  }
  .search input::placeholder {
    color: var(--muted);
  }
  .clear {
    display: grid;
    color: var(--text-2);
  }
  .status {
    margin-left: auto;
    font-size: 12.5px;
    color: var(--muted);
    white-space: nowrap;
  }
  .toast {
    position: fixed;
    bottom: 100px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--play-bg);
    color: var(--play-fg);
    padding: 10px 18px;
    border-radius: 8px;
    font-size: 13.5px;
    font-weight: 500;
    box-shadow: var(--shadow);
    z-index: 200;
    animation: rise 0.2s ease-out;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translate(-50%, 8px);
    }
  }
</style>
