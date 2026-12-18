<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library, type Album } from "../library.svelte";
  import { player } from "../player.svelte";
  import { nav } from "../nav.svelte";
  import Card from "../Card.svelte";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";

  const h = new Date().getHours();
  const greeting = $derived(t(h < 12 ? "home.morning" : h < 19 ? "home.afternoon" : "home.evening"));

  const recent = $derived(
    player.recent.map((k) => library.album(k)).filter((a): a is Album => !!a).slice(0, 8),
  );
  const newest = $derived([...library.albums].sort((a, b) => b.added - a.added).slice(0, 12));
  const artists = $derived(
    [...library.artists].sort((a, b) => b.tracks.length - a.tracks.length).slice(0, 12),
  );
</script>

<div class="view">
  <h1 class="view-title">{greeting}</h1>

  {#if !library.tracks.length}
    <div class="empty">
      {#if library.scanning}
        {t("home.reading")}
      {:else}
        {t("home.empty1")} <b>{library.musicDir}</b>.<br />
        {t("home.empty2")} <Icon name="refresh" size={14} /> {t("home.empty3")}
      {/if}
    </div>
  {:else}
    {#if recent.length}
      <div class="quick">
        {#each recent as a (a.key)}
          <div class="q" role="button" tabindex="-1" onclick={() => nav.go({ name: "album", key: a.key })} onkeydown={() => {}}>
            <Cover src={a.cover} size={64} radius={0} />
            <span>{a.title}</span>
            <button class="play-btn" onclick={(e) => { e.stopPropagation(); player.playList(a.tracks); }} aria-label={t("player.play")}>
              <Icon name="play" size={18} />
            </button>
          </div>
        {/each}
      </div>
    {/if}

    <h2 class="section-title">{t("home.recent")}</h2>
    <div class="grid">
      {#each newest as a (a.key)}
        <Card cover={a.cover} title={a.title} subtitle={a.artist} tracks={a.tracks} onopen={() => nav.go({ name: "album", key: a.key })} />
      {/each}
    </div>

    <h2 class="section-title">{t("home.artists")}</h2>
    <div class="grid">
      {#each artists as ar (ar.name)}
        <Card cover={ar.cover} title={ar.name} subtitle={t("kind.artist")} tracks={ar.tracks} round onopen={() => nav.go({ name: "artist", artist: ar.name })} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .quick {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 10px;
  }
  .q {
    display: flex;
    align-items: center;
    gap: 14px;
    background: var(--hover);
    border-radius: 6px;
    overflow: hidden;
    cursor: pointer;
    font-weight: 600;
    padding-right: 12px;
    transition: background 0.15s;
  }
  .q:hover {
    background: var(--active);
  }
  .q span {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .q .play-btn {
    width: 38px;
    height: 38px;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .q:hover .play-btn {
    opacity: 1;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
    grid-auto-rows: auto;
    margin: 0 -12px;
  }
</style>
