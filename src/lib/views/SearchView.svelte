<script lang="ts">
  import { t } from "../i18n.svelte";
  import { norm } from "../api";
  import { library } from "../library.svelte";
  import { nav } from "../nav.svelte";
  import Card from "../Card.svelte";
  import TrackList from "../TrackList.svelte";

  let { query }: { query: string } = $props();

  const words = $derived(norm(query).split(/\s+/).filter(Boolean));
  const matches = (s: string) => {
    const n = norm(s);
    return words.every((w) => n.includes(w));
  };

  const songs = $derived(library.tracks.filter((t) => matches(`${t.title} ${t.artist} ${t.album}`)).slice(0, 100));
  const albums = $derived(library.albums.filter((a) => matches(`${a.title} ${a.artist}`)).slice(0, 12));
  const artists = $derived(library.artists.filter((a) => matches(a.name)).slice(0, 12));
</script>

<div class="view">
  {#if !songs.length && !albums.length && !artists.length}
    <p class="empty">{t("search.none", { q: query })}</p>
  {/if}

  {#if artists.length}
    <h2 class="section-title">{t("nav.artists")}</h2>
    <div class="grid">
      {#each artists as ar (ar.name)}
        <Card cover={ar.cover} title={ar.name} subtitle={t("kind.artist")} tracks={ar.tracks} round onopen={() => nav.go({ name: "artist", artist: ar.name })} />
      {/each}
    </div>
  {/if}

  {#if albums.length}
    <h2 class="section-title">{t("nav.albums")}</h2>
    <div class="grid">
      {#each albums as a (a.key)}
        <Card cover={a.cover} title={a.title} subtitle={a.artist} tracks={a.tracks} onopen={() => nav.go({ name: "album", key: a.key })} />
      {/each}
    </div>
  {/if}

  {#if songs.length}
    <h2 class="section-title">{t("nav.songs")}</h2>
    <TrackList tracks={songs} />
  {/if}
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
    margin: 0 -12px;
  }
</style>
