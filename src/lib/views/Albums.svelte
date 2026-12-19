<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import { nav } from "../nav.svelte";
  import Card from "../Card.svelte";

  const full = $derived(library.albums.filter((a) => !a.single));
  const singles = $derived(library.albums.filter((a) => a.single));
</script>

<div class="view">
  <h1 class="view-title">{t("nav.albums")}</h1>
  <div class="grid">
    {#each full as a (a.key)}
      <Card cover={a.cover} title={a.title} subtitle={a.year ? `${a.year} · ${a.artist}` : a.artist} tracks={a.tracks} onopen={() => nav.go({ name: "album", key: a.key })} />
    {:else}
      {#if !singles.length}<p class="empty">{t("albums.none")}</p>{/if}
    {/each}
  </div>
  {#if singles.length}
    <h2 class="section-title">{t("albums.singles")} · {singles.length}</h2>
    <div class="grid">
      {#each singles as a (a.key)}
        <Card cover={a.cover} title={a.title} subtitle={a.year ? `${a.year} · ${a.artist}` : a.artist} tracks={a.tracks} onopen={() => nav.go({ name: "album", key: a.key })} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
    margin: 0 -12px;
  }
</style>
