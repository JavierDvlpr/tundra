<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import { nav } from "../nav.svelte";
  import Card from "../Card.svelte";
</script>

<div class="view">
  <h1 class="view-title">{t("nav.artists")}</h1>
  <div class="grid">
    {#each library.artists as ar (ar.name)}
      <Card cover={ar.cover} title={ar.name} subtitle={t("count.albums", { n: ar.albums.length })} tracks={ar.tracks} round onopen={() => nav.go({ name: "artist", artist: ar.name })} />
    {:else}
      <p class="empty">{t("artists.none")}</p>
    {/each}
  </div>
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
    margin: 0 -12px;
  }
</style>
