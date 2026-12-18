<script lang="ts">
  import qrcode from "qrcode-generator";
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import { player } from "../player.svelte";
  import { prefs } from "../prefs.svelte";
  import { integrations } from "../integrations.svelte";
  import { enterMini } from "../miniwindow";
  import Toggle from "../controls/Toggle.svelte";
  import Icon from "../Icon.svelte";

  const qr = $derived.by(() => {
    const url = integrations.remoteInfo?.url;
    if (!url) return "";
    const q = qrcode(0, "M");
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  });
</script>

<div class="view settings">
  <h1 class="view-title">{t("settings.title")}</h1>

  <section>
    <h2>{t("settings.playback")}</h2>
    <div class="row">
      <div class="txt">
        <strong>{t("settings.crossfade")}</strong>
        <small>{t("settings.crossfadeHint")}</small>
      </div>
      <div class="range">
        <input type="range" min="0" max="12" step="1" value={prefs.crossfade} oninput={(e) => (prefs.crossfade = Number((e.target as HTMLInputElement).value))} aria-label={t("settings.crossfade")} />
        <span class="val">{prefs.crossfade ? `${prefs.crossfade} s` : t("settings.off")}</span>
      </div>
    </div>
    <div class="row">
      <div class="txt">
        <strong>{t("settings.normalize")}</strong>
        <small>{t("settings.normalizeHint")}</small>
      </div>
      <Toggle checked={prefs.normalize} label={t("settings.normalize")} onchange={(v) => { prefs.normalize = v; player.refreshLevel(); }} />
    </div>
  </section>

  <section>
    <h2>{t("settings.look")}</h2>
    <div class="row">
      <div class="txt">
        <strong>{t("settings.dynamic")}</strong>
        <small>{t("settings.dynamicHint")}</small>
      </div>
      <Toggle checked={prefs.dynamicColors} label={t("settings.dynamic")} onchange={(v) => (prefs.dynamicColors = v)} />
    </div>
    <div class="row">
      <div class="txt">
        <strong>{t("settings.mini")}</strong>
        <small>{t("settings.miniHint")}</small>
      </div>
      <button class="btn" onclick={enterMini}><Icon name="mini" size={15} /> {t("settings.miniOpen")}</button>
    </div>
  </section>

  <section>
    <h2>{t("settings.lyrics")}</h2>
    <div class="row">
      <div class="txt">
        <strong>{t("settings.lyricsOnline")}</strong>
        <small>{t("settings.lyricsOnlineHint")}</small>
      </div>
      <Toggle checked={prefs.lyricsOnline} label={t("settings.lyricsOnline")} onchange={(v) => (prefs.lyricsOnline = v)} />
    </div>
  </section>

  <section>
    <h2>{t("settings.library")}</h2>
    <div class="row">
      <div class="txt">
        <strong>{t("settings.folder")}</strong>
        <small class="path">{library.musicDir}</small>
        <small>{t("settings.folderHint")}</small>
      </div>
      <div class="btns">
        <button class="btn" onclick={() => library.chooseDir()}><Icon name="folder" size={15} /> {t("settings.change")}</button>
        <button class="btn" onclick={() => library.scan()} disabled={library.scanning}><Icon name="refresh" size={15} /> {t("settings.rescan")}</button>
      </div>
    </div>
  </section>

  <section>
    <h2>{t("settings.remote")}</h2>
    <div class="row">
      <div class="txt">
        <strong>{t("settings.remoteOn")}</strong>
        <small>{t("settings.remoteHint")}</small>
      </div>
      <Toggle checked={prefs.remote} label={t("settings.remoteOn")} onchange={(v) => (prefs.remote = v)} />
    </div>
    {#if integrations.remoteError}<p class="error">{integrations.remoteError}</p>{/if}
    {#if prefs.remote && integrations.remoteInfo}
      <div class="remote">
        <div class="qr" aria-label={t("settings.remoteQr")}>{@html qr}</div>
        <div class="txt">
          <strong>{t("settings.remoteScan")}</strong>
          <code>{integrations.remoteInfo.url}</code>
          <small>{t("settings.remoteNote")}</small>
        </div>
      </div>
    {/if}
  </section>

  <section>
    <h2>Discord</h2>
    <div class="row">
      <div class="txt">
        <strong>{t("settings.discordOn")}</strong>
        <small>{t("settings.discordHint")}</small>
      </div>
      <Toggle checked={prefs.discord} label={t("settings.discordOn")} onchange={(v) => (prefs.discord = v)} />
    </div>
    {#if prefs.discord}
      <div class="discord">
        <label>
          {t("settings.discordId")}
          <input value={prefs.discordAppId} onchange={(e) => (prefs.discordAppId = (e.target as HTMLInputElement).value)} placeholder="1234567890123456789" inputmode="numeric" />
        </label>
        <ol>
          <li>{t("settings.discordStep1")}</li>
          <li>{t("settings.discordStep2")}</li>
          <li>{t("settings.discordStep3")}</li>
        </ol>
        <p class="status" class:ok={integrations.discordStatus === "on"}>
          {integrations.discordStatus === "on"
            ? t("settings.discordConnected")
            : integrations.discordStatus === "connecting"
              ? t("settings.discordConnecting")
              : integrations.discordStatus === "error"
                ? t("settings.discordError")
                : t("settings.discordNeedId")}
        </p>
      </div>
    {/if}
  </section>

  <p class="about">Tundra 0.2.0 · MIT</p>
</div>

<style>
  .settings {
    max-width: 860px;
  }
  section {
    margin-bottom: 28px;
  }
  h2 {
    font-size: 13px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
    margin: 0 0 8px;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    padding: 14px 0;
    border-bottom: 1px solid var(--line);
  }
  .txt {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .txt strong {
    font-size: 14.5px;
  }
  small {
    font-size: 12.5px;
    color: var(--text-2);
    line-height: 1.45;
  }
  .path {
    color: var(--text);
    word-break: break-all;
  }
  .range {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: none;
  }
  .range input {
    width: 180px;
    accent-color: var(--accent);
  }
  .val {
    width: 56px;
    font-variant-numeric: tabular-nums;
    color: var(--text-2);
    font-size: 13px;
  }
  .btns {
    display: flex;
    gap: 8px;
    flex: none;
  }
  .btn {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 8px 14px;
    border-radius: 18px;
    background: var(--hover);
    font-weight: 600;
    font-size: 13px;
    white-space: nowrap;
  }
  .btn:hover {
    background: var(--active);
  }
  .remote {
    display: flex;
    gap: 20px;
    align-items: center;
    padding: 16px 0;
  }
  .qr {
    width: 150px;
    height: 150px;
    flex: none;
    background: #fff;
    border-radius: 10px;
    padding: 6px;
  }
  .qr :global(svg) {
    width: 100%;
    height: 100%;
  }
  code {
    font-size: 13px;
    background: var(--hover);
    padding: 4px 8px;
    border-radius: 5px;
    width: fit-content;
    user-select: all;
  }
  .discord {
    padding: 14px 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .discord label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 12.5px;
    color: var(--text-2);
    max-width: 340px;
  }
  .discord input {
    height: 36px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: var(--surface-2);
    color: var(--text);
    outline: none;
  }
  .discord ol {
    margin: 0;
    padding-left: 20px;
    font-size: 13px;
    color: var(--text-2);
    line-height: 1.6;
  }
  .status {
    font-size: 13px;
    color: var(--text-2);
    margin: 0;
  }
  .status.ok {
    color: var(--accent);
  }
  .error {
    color: #e5484d;
    font-size: 13px;
  }
  .about {
    color: var(--muted);
    font-size: 12px;
  }
</style>
