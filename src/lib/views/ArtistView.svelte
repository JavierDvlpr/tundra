<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import { nav } from "../nav.svelte";
  import Card from "../Card.svelte";
  import DetailHeader from "../DetailHeader.svelte";
  import TrackList from "../TrackList.svelte";

  let { artist: name }: { artist: string } = $props();
  const artist = $derived(library.artist(name));
</script>

<div class="view">
  {#if artist}
    <DetailHeader kind={t("kind.artist")} title={artist.name} cover={artist.cover} tracks={artist.tracks} round>
      {#snippet meta()}
        <span>{t("count.albums", { n: artist.albums.length })} ·</span>
      {/snippet}
    </DetailHeader>

    <h2 class="section-title">{t("nav.albums")}</h2>
    <div class="grid">
      {#each artist.albums as a (a.key)}
        <Card cover={a.cover} title={a.title} subtitle={a.year ? String(a.year) : t("kind.album")} tracks={a.tracks} onopen={() => nav.go({ name: "album", key: a.key })} />
      {/each}
    </div>

    <h2 class="section-title">{t("nav.songs")}</h2>
    <TrackList tracks={artist.tracks} />
  {:else}
    <p class="empty">{t("artist.gone")}</p>
  {/if}
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
    margin: 0 -12px;
  }
</style>
