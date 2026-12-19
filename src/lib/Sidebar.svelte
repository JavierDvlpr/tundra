<script lang="ts">
  import { ui } from "./ui.svelte";
  import { t, type Key } from "./i18n.svelte";
  import { api } from "./api";
  import { library } from "./library.svelte";
  import { nav, type Route } from "./nav.svelte";
  import Icon from "./Icon.svelte";
  import { SMART, smartCover } from "./smart";

  const items: { label: Key; icon: string; route: Route }[] = [
    { label: "nav.home", icon: "home", route: { name: "home" } },
    { label: "nav.songs", icon: "songs", route: { name: "songs" } },
    { label: "nav.albums", icon: "album", route: { name: "albums" } },
    { label: "nav.artists", icon: "artist", route: { name: "artists" } },
    { label:"nav.genres",icon:"genres",route:{name:"genres"} },
    { label: "nav.favorites", icon: "heart", route: { name: "smart", id: "liked" } },
    { label: "nav.stats", icon: "stats", route: { name: "stats" } },
    { label: "nav.dj", icon: "dj", route: { name: "dj" } },
    { label: "nav.party", icon: "party", route: { name: "party" } },
  ];
  let smartOpen = $state(localStorage.getItem("tundra.smartOpen") !== "0");

  const active = (r: Route) =>
    !nav.query && nav.route.name === r.name && (r.name !== "smart" || (nav.route.name === "smart" && nav.route.id === r.id));

  async function newPlaylist() {
    const id = await api.createPlaylist(t("playlist.defaultName", { n: library.playlists.length + 1 }));
    await library.loadPlaylists();
    nav.go({ name: "playlist", id });
  }
</script>

<nav class="side">
  <div class="brand">
    <Icon name="logo" size={26} stroke={1.9} />
    <span>Tundra</span>
  </div>

  <div class="group">
    {#each items as it}
      <button class="item" class:active={active(it.route)} onclick={() => nav.go(it.route)}>
        <Icon name={it.icon} size={20} />
        {t(it.label)}
      </button>
    {/each}
  </div>

  <div class="pl-head">
    <span>{t("nav.playlists")}</span>
    <span class="pl-btns">
      <button class="icon-btn" onclick={() => (ui.importing = true)} title={t("import.title")}><Icon name="import" size={17} /></button>
      <button class="icon-btn" onclick={newPlaylist} title={t("nav.newPlaylist")}><Icon name="plus" size={18} /></button>
    </span>
  </div>
  <div class="pl-list">
    <button
      class="smart-head"
      onclick={() => {
        smartOpen = !smartOpen;
        localStorage.setItem("tundra.smartOpen", smartOpen ? "1" : "0");
      }}
      aria-expanded={smartOpen}
    >
      {t("nav.smart")}
      <span class="chev" class:open={smartOpen}><Icon name="right" size={14} /></span>
    </button>
    {#if smartOpen}
      {#each SMART.filter((x) => x.id !== "liked") as sl (sl.id)}
        <button
          class="item pl smart"
          class:active={!nav.query && nav.route.name === "smart" && nav.route.id === sl.id}
          onclick={() => nav.go({ name: "smart", id: sl.id })}
        >
          <img class="tile" src={smartCover(sl.colors, sl.id)} alt="" />
          <span class="name">{t(sl.name)}</span>
        </button>
      {/each}
    {/if}
    {#each library.playlists as p (p.id)}
      <button
        class="item pl"
        class:active={!nav.query && nav.route.name === "playlist" && nav.route.id === p.id}
        onclick={() => nav.go({ name: "playlist", id: p.id })}
      >
        <span class="name">{p.name}</span>
        <span class="count">{p.count}</span>
      </button>
    {:else}
      <p class="hint">{t("nav.playlistHint")}</p>
    {/each}
  </div>

  <div class="foot">
    <button class="folder" onclick={() => library.chooseDir()} title={t("nav.changeFolder")}>
      <Icon name="folder" size={16} />
      <span>{library.musicDir?.split(/[\\/]/).pop()}</span>
    </button>
    <button class="icon-btn" class:on={nav.route.name === "appearance" && !nav.query} onclick={() => nav.go({ name: "appearance" })} title={t("look.title")} aria-label={t("look.title")}><Icon name="palette" size={16} /></button>
    <button class="icon-btn" class:on={nav.route.name === "settings" && !nav.query} onclick={() => nav.go({ name: "settings" })} title={t("nav.settings")}>
      <Icon name="settings" size={16} />
    </button>
    <button class="icon-btn" class:spin={library.scanning} onclick={() => library.scan()} title={t("nav.rescan")}>
      <Icon name="refresh" size={16} />
    </button>
  </div>
</nav>

<style>
  .pl-btns {
    display: flex;
    gap: 2px;
  }
  .smart-head {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    padding: 6px 14px;
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .smart-head:hover {
    color: var(--text-2);
  }
  .chev {
    margin-left: auto;
    display: grid;
    transition: transform 0.15s;
  }
  .chev.open {
    transform: rotate(90deg);
  }
  .tile { width: 26px; height: 26px; border-radius: 6px; flex: none; }
  .group .tile { margin: -3px; }
  .item.smart {
    padding: 5px 11px;
    gap: 10px;
    justify-content: flex-start;
  }
  .side {
    width: 240px;
    background: var(--surface);
    border-radius: var(--radius);
    display: flex;
    flex-direction: column;
    padding: 16px 8px 8px;
    min-height: 0;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 14px 18px;
    font-family: var(--display-font);
    font-size: 21px;
    font-weight: 700;
    letter-spacing: 0.01em;
    color: var(--accent-strong);
  }
  .brand span {
    color: var(--text);
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 9px 14px;
    border-radius: 6px;
    color: var(--text-2);
    font-weight: 600;
    text-align: left;
  }
  .item:hover {
    color: var(--text);
    background: var(--hover);
  }
  .item.active {
    color: var(--text);
    background: var(--active);
  }
  .pl-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 22px 8px 6px 14px;
    color: var(--text-2);
    font-weight: 600;
    font-size: 13px;
    border-top: 1px solid var(--line);
    margin-top: 16px;
  }
  .pl-list {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .pl {
    font-weight: 500;
    justify-content: space-between;
  }
  .pl .name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .pl .count {
    font-size: 12px;
    color: var(--muted);
  }
  .hint {
    color: var(--muted);
    font-size: 12.5px;
    padding: 4px 14px;
    line-height: 1.5;
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-top: 1px solid var(--line);
    padding: 8px 4px 0 10px;
  }
  .folder {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
    font-size: 12.5px;
    min-width: 0;
  }
  .folder span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .folder:hover {
    color: var(--text);
  }
  .spin :global(svg) {
    animation: spin 1s linear infinite;
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
</style>
