<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import { nav } from "../nav.svelte";
  import Card from "../Card.svelte";
</script>

<div class="view">
  <h1 class="view-title">{t("nav.albums")}</h1>
  <div class="grid">
    {#each library.albums as a (a.key)}
      <Card cover={a.cover} title={a.title} subtitle={a.year ? `${a.year} · ${a.artist}` : a.artist} tracks={a.tracks} onopen={() => nav.go({ name: "album", key: a.key })} />
    {:else}
      <p class="empty">{t("albums.none")}</p>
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
