<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import Icon from "../Icon.svelte";
</script>

<div class="setup">
  <div class="box">
    <div class="logo"><Icon name="logo" size={56} stroke={1.6} /></div>
    <h1>Tundra</h1>
    <p>{t("setup.tagline")}</p>
    {#if library.defaultDir}
      <button class="primary" onclick={() => library.setDir(library.defaultDir!)}>
        {t("setup.useMusic")}
        <small>{library.defaultDir}</small>
      </button>
    {/if}
    <button class="pill" onclick={() => library.chooseDir()}>{t("setup.choose")}</button>
  </div>
</div>

<style>
  .setup {
    height: 100%;
    display: grid;
    place-items: center;
  }
  .box {
    width: 420px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .logo {
    color: var(--accent-strong);
  }
  h1 {
    font-size: 40px;
    font-weight: 800;
  }
  p {
    color: var(--text-2);
    line-height: 1.6;
    margin: 0 0 12px;
  }
  .primary {
    width: 100%;
    padding: 14px;
    border-radius: 10px;
    background: var(--play-bg);
    color: var(--play-fg);
    font-weight: 600;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .primary small {
    font-weight: 400;
    opacity: 0.7;
  }
</style>
