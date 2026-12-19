<script lang="ts">
  import qrcode from "qrcode-generator";
  import { t, LANGS, i18n } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import { player } from "../player.svelte";
  import { prefs } from "../prefs.svelte";
  import { integrations } from "../integrations.svelte";
  import { enterMini } from "../miniwindow";
  import Toggle from "../controls/Toggle.svelte";
  import Knob from "../controls/Knob.svelte";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";
  import Studio from "../LibraryTools.svelte";
  import Module from "./settings/Module.svelte";
  import { nav } from "../nav.svelte";
  import { lastfm } from "../lastfm.svelte";
  import { updates } from "../updates.svelte";
  let lfKey = $state("");
  let lfSecret = $state("");
  let lfHelp = $state(false);
  import { similar } from "../radio";
  import { likes } from "../likes.svelte";

  function qrSvg(url: string | undefined) {
    if (!url) return "";
    const q = qrcode(0, "M");
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 5, margin: 1, scalable: true });
  }
  const qr = $derived(qrSvg(integrations.remoteInfo?.url));
  const guestQr = $derived(prefs.party ? qrSvg(integrations.remoteInfo?.guestUrl) : "");

  // Canción de ejemplo para las vistas previas: la que suena, o la primera con carátula.
  const sample = $derived(player.current ?? library.tracks.find((x) => x.cover) ?? null);

  // ---- Vista previa del fundido: dos "canciones" hechas de barras ----
  const W = 340;
  const H = 84;
  const bars = Array.from({ length: 86 }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)));
  const cf = $derived(prefs.crossfade);
  // La perilla se mueve fino; el ajuste guardado es en segundos enteros.
  let cfRaw = $state(prefs.crossfade);
  const overlap = $derived((cf / 12) * 150);
  const mid = W / 2;
  const aEnd = $derived(mid + overlap / 2);
  const bStart = $derived(mid - overlap / 2);
  function env(x: number, which: "a" | "b") {
    if (which === "a") return x < bStart ? 1 : x > aEnd ? 0 : overlap ? 1 - (x - bStart) / overlap : 1;
    return x > aEnd ? 1 : x < bStart ? 0 : overlap ? (x - bStart) / overlap : 1;
  }

  const meters = [0.92, 0.42, 0.7, 0.28, 0.82, 0.55];
  const lyricLines = $derived([t("settings.lyricSample1"), t("settings.lyricSample2"), t("settings.lyricSample3")]);
  const counts = $derived({ songs: library.tracks.length, albums: library.albums.length, artists: library.artists.length });
  let discordHelp = $state(false);
  const radioPreview = $derived(sample ? similar([sample], library.tracks, new Set([sample.id]), 3, new Set(likes.ids)) : []);
  const sections = ["settings.general", "settings.playback", "settings.library", "settings.remote", "settings.services"] as const;
  let selected = $state(0);
</script>

<div class="view settings">
  <header class="head">
    <h1 class="view-title">{t("settings.title")}</h1>
    <span class="ver">Tundra {updates.version}</span>
  </header>

  <nav aria-label={t("settings.title")}>
    {#each sections as label, index}
      <button aria-pressed={selected === index} onclick={() => selected = index}>{t(label)}</button>
    {/each}
  </nav>
  {#key selected}
  <div class="panels">
    {#if selected === 1}
      <!-- Fundido -->
      <Module title={t("settings.crossfade")} desc={t("settings.crossfadeHint")}>
        {#snippet screen()}
          <div class="readout"><b>{cf ? `${cf} s` : t("settings.gapless")}</b></div>
          <svg viewBox="0 0 {W} {H}" class="xf" preserveAspectRatio="none" aria-hidden="true">
            {#each bars as b, i (i)}
              {@const x = 6 + i * 3.9}
              {@const ga = x <= aEnd ? env(x, "a") : 0}
              {@const gb = x >= bStart ? env(x, "b") : 0}
              {#if ga > 0}<rect x={x} y={H / 2 - (b * ga * H) / 2.4} width="2.2" height={(b * ga * H) / 1.2} rx="1" class="wa" />{/if}
              {#if gb > 0}<rect x={x + 1} y={H / 2 - (bars[(i + 31) % bars.length] * gb * H) / 2.4} width="2.2" height={(bars[(i + 31) % bars.length] * gb * H) / 1.2} rx="1" class="wb" />{/if}
            {/each}
            {#if cf === 0}<line x1={mid} x2={mid} y1="6" y2={H - 6} class="cut" />{/if}
          </svg>
        {/snippet}
        {#snippet control()}
          <Knob value={cfRaw} min={0} max={12} def={0} size={46} bipolar={false} format={(v) => (Math.round(v) ? `${Math.round(v)} s` : t("settings.off"))} onchange={(v) => { cfRaw = v; prefs.crossfade = v; }} />
        {/snippet}
      </Module>
      <!-- Igualar volumen -->
      <Module title={t("settings.normalize")} desc={t("settings.normalizeShort")}>
        {#snippet screen()}
          <div class="meters" class:even={prefs.normalize}>
            {#each meters as m, i (i)}<span style="--h: {m}"><i></i></span>{/each}
          </div>
        {/snippet}
        {#snippet control()}
          <Toggle checked={prefs.normalize} label={t("settings.normalize")} onchange={(v) => { prefs.normalize = v; player.refreshLevel(); }} />
        {/snippet}
      </Module>
      <!-- Sigue sonando -->
      <Module title={t("radio.title")} desc={t("radio.desc")}>
        {#snippet screen()}
          <div class="radio" class:off={!prefs.autoplay}>
            {#if sample}
              <div class="rq now"><Cover src={sample.cover} size={26} radius={3} /><span><b>{sample.title}</b> · {sample.artist}</span></div>
            {/if}
            {#each radioPreview as r (r.id)}
              <div class="rq"><Cover src={r.cover} size={26} radius={3} /><span><Icon name="sparkle" size={11} /> <b>{r.title}</b> · {r.artist}</span></div>
            {/each}
          </div>
        {/snippet}
        {#snippet control()}
          <Toggle checked={prefs.autoplay} label={t("radio.title")} onchange={(v) => (prefs.autoplay = v)} />
        {/snippet}
      </Module>
    {:else if selected === 0}
      <Module title={t("look.language")}>
        {#snippet control()}
          <select aria-label={t("look.language")} value={i18n.lang} onchange={(e) => {
            const lang = LANGS.find((l) => l.id === e.currentTarget.value);
            if (lang) i18n.set(lang.id);
          }}>
            {#each LANGS as lang}<option value={lang.id}>{lang.name}</option>{/each}
          </select>
        {/snippet}
      </Module>
      <button class="appearance" onclick={() => nav.go({name:"appearance"})}>{t("look.title")} <Icon name="right" size={16}/></button>
      <!-- Mini reproductor -->
      <Module title={t("settings.mini")} desc={t("settings.miniShort")}>
        {#snippet screen()}
          <button class="mini-prev" onclick={enterMini} aria-label={t("settings.miniOpen")}>
            <Cover src={sample?.cover ?? null} size={40} radius={4} />
            <span class="mt"><b>{sample?.title ?? "Tundra"}</b><small>{sample?.artist ?? ""}</small></span>
            <Icon name="prev" size={13} /><span class="mp"><Icon name="play" size={11} /></span><Icon name="next" size={13} />
            <span class="mini-bar"></span>
          </button>
        {/snippet}
        {#snippet control()}
          <button class="btn" onclick={enterMini}><Icon name="mini" size={15} /> {t("settings.miniOpen")}</button>
        {/snippet}
      </Module>
      <!-- Bandeja -->
      <Module title={t("settings.tray")} desc={t("settings.trayShort")}>
        {#snippet screen()}
          <div class="taskbar">
            <span class="tb-icons"><i></i><i></i><i></i></span>
            <span class="tb-tray" class:on={prefs.closeToTray}><Icon name="logo" size={13} /></span>
            <span class="tb-clock">22:41</span>
          </div>
        {/snippet}
        {#snippet control()}
          <Toggle checked={prefs.closeToTray} label={t("settings.tray")} onchange={(v) => (prefs.closeToTray = v)} />
        {/snippet}
      </Module>
    {:else if selected === 2}
      <Studio />
      <!-- Biblioteca -->
      <Module title={t("settings.folder")} desc={t("settings.folderHint")}>
        {#snippet screen()}
          <div class="lib">
            <code class="path">{library.musicDir}</code>
            <div class="nums">
              <span><b>{counts.songs}</b>{t("settings.nSongs")}</span>
              <span><b>{counts.albums}</b>{t("settings.nAlbums")}</span>
              <span><b>{counts.artists}</b>{t("settings.nArtists")}</span>
            </div>
            <span class="watch" class:busy={library.scanning}><i></i>{library.scanning ? t("settings.scanning") : t("settings.watching")}</span>
          </div>
        {/snippet}
        {#snippet control()}
          <div class="btns">
            <button class="btn" onclick={() => library.chooseDir()}><Icon name="folder" size={15} /> {t("settings.change")}</button>
            <button class="btn" onclick={() => library.scan()} disabled={library.scanning}><Icon name="refresh" size={15} /> {t("settings.rescan")}</button>
            <button class="btn" onclick={() => nav.go({ name: "dupes" })}><Icon name="copy" size={15} /> {t("dupes.title")}</button>
          </div>
        {/snippet}
      </Module>
      <!-- Letras -->
      <Module kicker={t("settings.lyrics")} title={t("settings.lyricsOnline")} desc={t("settings.lyricsShort")}>
        {#snippet screen()}
          <div class="lyr" class:off={!prefs.lyricsOnline}>
            {#each lyricLines as l, i (i)}<p class:now={i === 1}>{l}</p>{/each}
          </div>
        {/snippet}
        {#snippet control()}
          <Toggle checked={prefs.lyricsOnline} label={t("settings.lyricsOnline")} onchange={(v) => (prefs.lyricsOnline = v)} />
        {/snippet}
      </Module>
    {:else if selected === 3}
      <!-- Control desde el celular -->
      <Module title={t("settings.remoteOn")} desc={prefs.remote ? t("settings.remoteNote") : t("settings.remoteHint")}>
        {#snippet screen()}
          <div class="phone-wrap">
            <div class="phone" class:on={prefs.remote && !!qr}>
              {#if prefs.remote && qr}
                <div class="qr">{@html qr}</div>
                <small>{t("settings.remoteScanShort")}</small>
              {:else}
                <Icon name="phone" size={22} />
                <small>{t("settings.off")}</small>
              {/if}
            </div>
            {#if prefs.remote && integrations.remoteInfo}<code class="url">{integrations.remoteInfo.url}</code>{/if}
          </div>
          {#if integrations.remoteError}<p class="error">{integrations.remoteError}</p>{/if}
        {/snippet}
        {#snippet control()}
          <Toggle checked={prefs.remote} label={t("settings.remoteOn")} onchange={(v) => (prefs.remote = v)} />
        {/snippet}
      </Module>
      <!-- Modo fiesta -->
      <Module title={t("party.title")} desc={t("party.desc")}>
        {#snippet screen()}
          <div class="phone-wrap">
            <div class="phone party" class:on={!!guestQr}>
              {#if guestQr}
                <div class="qr">{@html guestQr}</div>
                <small>{t("party.scan")}</small>
              {:else}
                <Icon name="sparkle" size={22} />
                <small>{t("settings.off")}</small>
              {/if}
            </div>
            <ul class="party-how">
              <li>{t("party.how1")}</li>
              <li>{t("party.how2")}</li>
              <li>{t("party.how3")}</li>
            </ul>
          </div>
        {/snippet}
        {#snippet control()}
          <Toggle checked={prefs.party} label={t("party.title")} onchange={(v) => { prefs.party = v; if (v) prefs.remote = true; }} />
        {/snippet}
      </Module>
    {:else if selected === 4}
      <!-- Last.fm -->
      <Module kicker="Last.fm" title={t("lastfm.title")} desc={t("lastfm.desc")}>
        {#snippet screen()}
          <div class="lf">
            {#if lastfm.status.user}
              <div class="lf-user"><span class="lf-dot"></span><b>{lastfm.status.user}</b><small>{t("lastfm.connected")}</small></div>
              {#if lastfm.status.pending}<small class="lf-pend">{t("lastfm.pending", { n: lastfm.status.pending })}</small>{/if}
            {:else if lastfm.waiting}
              <p>{t("lastfm.waiting")}</p>
              <div class="btns"><button class="btn" onclick={() => lastfm.finish()}>{t("lastfm.done")}</button><button class="btn" onclick={() => (lastfm.waiting = null)}>{t("playlist.cancel")}</button></div>
            {:else if lastfm.status.hasKey}
              <button class="btn" onclick={() => lastfm.connect()}>{t("lastfm.connect")}</button>
            {:else}
              <input bind:value={lfKey} placeholder={t("lastfm.key")} aria-label={t("lastfm.key")} />
              <input bind:value={lfSecret} placeholder={t("lastfm.secret")} aria-label={t("lastfm.secret")} type="password" />
              <div class="btns">
                <button class="btn" disabled={!lfKey || !lfSecret} onclick={() => lastfm.saveKeys(lfKey, lfSecret)}>{t("lastfm.save")}</button>
                <button class="link" onclick={() => (lfHelp = !lfHelp)}>{t("settings.discordHow")}</button>
              </div>
              {#if lfHelp}<p class="lf-help">{t("lastfm.help")}</p>{/if}
            {/if}
            {#if lastfm.error}<p class="error">{lastfm.error}</p>{/if}
          </div>
        {/snippet}
        {#snippet control()}
          {#if lastfm.status.user}<button class="btn" onclick={() => lastfm.logout()}>{t("lastfm.logout")}</button>{/if}
        {/snippet}
      </Module>
      <!-- Discord -->
      <Module kicker="Discord" title={t("settings.discordOn")} desc={t("settings.discordHint")}>
        {#snippet screen()}
          <div class="dc" class:off={!prefs.discord}>
            <span class="dc-k">{t("settings.discordListening")}</span>
            <div class="dc-row">
              <Cover src={sample?.cover ?? null} size={52} radius={6} />
              <div class="dc-t">
                <b>{sample?.title ?? "—"}</b>
                <small>{sample?.artist ?? ""}</small>
                <small>{sample?.album ?? ""}</small>
              </div>
            </div>
            <span class="dc-status" class:ok={integrations.discordStatus === "on"}>
              {integrations.discordStatus === "on"
                ? t("settings.discordConnected")
                : integrations.discordStatus === "connecting"
                  ? t("settings.discordConnecting")
                  : integrations.discordStatus === "error"
                    ? t("settings.discordError")
                    : prefs.discord
                      ? t("settings.discordNeedId")
                      : t("settings.discordPreview")}
            </span>
          </div>
          {#if prefs.discord}
            <div class="dc-setup">
              <input value={prefs.discordAppId} onchange={(e) => (prefs.discordAppId = (e.target as HTMLInputElement).value)} placeholder={t("settings.discordId")} inputmode="numeric" aria-label={t("settings.discordId")} />
              <button class="link" onclick={() => (discordHelp = !discordHelp)}>{t("settings.discordHow")}</button>
              {#if discordHelp}
                <ol>
                  <li>{t("settings.discordStep1")}</li>
                  <li>{t("settings.discordStep2")}</li>
                  <li>{t("settings.discordStep3")}</li>
                </ol>
              {/if}
            </div>
          {/if}
        {/snippet}
        {#snippet control()}
          <Toggle checked={prefs.discord} label={t("settings.discordOn")} onchange={(v) => (prefs.discord = v)} />
        {/snippet}
      </Module>
      <!-- Actualizaciones -->
      <Module kicker={t("update.kicker")} title={t("update.title")} desc={updates.enabled ? t("update.desc") : t("update.off")}>
        {#snippet screen()}
          <div class="upd">
            <span class="upd-v">v{updates.version}</span>
            {#if updates.available}
              <span class="upd-new">→ v{updates.available.version}</span>
              <button class="btn" onclick={() => updates.install()} disabled={updates.installing}>
                {updates.installing ? t("update.installing") : updates.available.installer ? t("update.install") : t("update.open")}
              </button>
            {:else if updates.checked}
              <small>{t("update.latest")}</small>
            {/if}
          </div>
          {#if updates.error}<p class="error">{updates.error}</p>{/if}
        {/snippet}
        {#snippet control()}
          <button class="btn" onclick={() => updates.check()} disabled={!updates.enabled || updates.checking}><Icon name="refresh" size={15} /> {t("update.check")}</button>
        {/snippet}
      </Module>
    {/if}
  </div>
  {/key}
</div>

<style>
  .settings {
    width: 100%;
    height: calc(100% - 56px);
    padding: 0;
    display: grid;
    grid-template-columns: clamp(172px, 16vw, 224px) minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    border-top: 1px solid var(--line);
  }
  .head, nav {
    background: color-mix(in srgb, var(--bg) 45%, var(--surface));
    border-right: 1px solid var(--line);
  }
  .head { padding: 18px 20px 12px; }
  .head .view-title { font-size: 20px; margin: 0 0 3px; }
  .ver { font-size: 12px; color: var(--text-2); }
  nav { grid-row: 2; padding: 0 8px; overflow-y: auto; }
  nav button {
    display: block;
    width: 100%;
    position: relative;
    padding: 10px 12px;
    margin-bottom: 3px;
    border-radius: 5px;
    text-align: left;
    font-size: 13px;
    color: var(--text-2);
  }
  nav button:hover { background: var(--hover); }
  nav button[aria-pressed="true"] {
    color: var(--text);
    background: var(--active);
    font-weight: 600;
  }
  nav button[aria-pressed="true"]::before {
    content: "";
    position: absolute;
    inset: 9px auto 9px 0;
    width: 3px;
    background: var(--accent-strong);
    border-radius: 3px;
  }
  .panels {
    grid-area: 1 / 2 / 3 / 3;
    container-type: inline-size;
    overflow-y: auto;
    padding: 0 clamp(14px, 2vw, 32px) 20px;
  }

  /* Fundido */
  .xf {
    width: 100%;
    height: 66px;
  }
  .wa {
    fill: var(--wave-low);
  }
  .wb {
    fill: var(--wave-high);
    opacity: 0.85;
  }
  .cut {
    stroke: var(--text);
    stroke-width: 1;
    stroke-dasharray: 3 3;
    opacity: 0.6;
  }
  .xf rect {
    transition: y 0.25s, height 0.25s;
  }
  .readout {
    align-self: flex-end;
    margin-bottom: 2px;
    font-variant-numeric: tabular-nums;
    font-size: 13px;
    color: var(--wave-high);
  }

  /* Volumen */
  .meters {
    height: 84px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 7px;
  }
  .meters span {
    width: 12px;
    height: 100%;
    display: flex;
    align-items: flex-end;
    background: color-mix(in srgb, var(--wave-low) 15%, transparent);
    border-radius: 3px;
  }
  .meters i {
    width: 100%;
    height: calc(var(--h) * 100%);
    border-radius: 3px;
    background: linear-gradient(to top, var(--wave-low), var(--wave-mid) 70%, var(--wave-high));
    transition: height 0.6s cubic-bezier(0.3, 1.4, 0.5, 1);
  }
  .meters.even i {
    height: 62%;
  }

  select { font: inherit; background: var(--surface-2); color: var(--text); border: 1px solid var(--line); padding: 6px 12px; border-radius: 6px; }
  .appearance { width: 100%; display: flex; align-items: center; justify-content: space-between; padding: 15px 0; border-bottom: 1px solid var(--line); font-weight: 600; }
  .appearance:hover { color: var(--accent-strong); }

  /* Mini reproductor */
  .mini-prev {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--surface-2);
    box-shadow: var(--shadow);
    margin: 14px 0;
    overflow: hidden;
    color: var(--text-2);
    transition: transform 0.15s;
  }
  .mini-prev:hover {
    transform: translateY(-2px);
  }
  .mt {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    text-align: left;
  }
  .mt b,
  .mt small {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .mt b {
    font-size: 12.5px;
    color: var(--text);
  }
  .mt small {
    font-size: 11px;
  }
  .mp {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--play-bg);
    color: var(--play-fg);
  }
  .mini-bar {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 3px;
    width: 42%;
    background: var(--text);
  }

  /* Letras */
  .lyr {
    height: 84px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    transition: opacity 0.3s;
  }
  .lyr p {
    margin: 0;
    font-weight: 800;
    font-size: 14px;
    color: color-mix(in srgb, var(--wave-high) 40%, transparent);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .lyr p.now {
    color: var(--wave-high);
    font-size: 16px;
  }
  .lyr.off {
    opacity: 0.35;
  }

  /* Sigue sonando */
  .radio {
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: opacity 0.3s;
  }
  .radio.off .rq:not(.now) {
    opacity: 0.25;
  }
  .rq {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 12px;
    color: color-mix(in srgb, var(--wave-high) 65%, transparent);
    min-width: 0;
  }
  .rq span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .rq b {
    color: var(--wave-high);
    font-weight: 600;
  }
  .rq :global(svg) {
    color: var(--wave-low);
    vertical-align: -1px;
  }
  .rq.now {
    padding-bottom: 6px;
    border-bottom: 1px dashed color-mix(in srgb, var(--wave-high) 20%, transparent);
  }

  /* Bandeja */
  .taskbar {
    margin: 22px 0;
    height: 34px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--wave-high) 8%, transparent);
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
  }
  .tb-icons {
    flex: 1;
    display: flex;
    gap: 6px;
  }
  .tb-icons i {
    width: 14px;
    height: 14px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--wave-high) 25%, transparent);
  }
  .tb-tray {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 4px;
    color: color-mix(in srgb, var(--wave-high) 35%, transparent);
    transition: all 0.3s;
  }
  .tb-tray.on {
    color: var(--wave-high);
    background: color-mix(in srgb, var(--wave-low) 35%, transparent);
  }
  .tb-clock {
    font-size: 11px;
    color: color-mix(in srgb, var(--wave-high) 70%, transparent);
    font-variant-numeric: tabular-nums;
  }

  /* Biblioteca */
  .lib {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 4px 0;
  }
  .path {
    font-family: "Cascadia Mono", Consolas, monospace;
    font-size: 12.5px;
    color: var(--wave-high);
    word-break: break-all;
  }
  .nums {
    display: flex;
    gap: 22px;
  }
  .nums span {
    display: flex;
    flex-direction: column;
    font-size: 11px;
    color: color-mix(in srgb, var(--wave-high) 60%, transparent);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .nums b {
    font-size: 24px;
    color: var(--wave-high);
    font-variant-numeric: tabular-nums;
    letter-spacing: 0;
  }
  .watch {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 11.5px;
    color: color-mix(in srgb, var(--wave-high) 70%, transparent);
  }
  .watch i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--wave-low);
    animation: pulse 2s infinite;
  }
  .watch.busy i {
    background: var(--wave-mid);
    animation-duration: 0.6s;
  }
  @keyframes pulse {
    50% {
      opacity: 0.25;
    }
  }

  /* Celular */
  .phone-wrap {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 6px 0;
  }
  .phone {
    flex: none;
    width: 78px;
    height: 136px;
    border-radius: 14px;
    border: 3px solid color-mix(in srgb, var(--wave-high) 35%, transparent);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: color-mix(in srgb, var(--wave-high) 50%, transparent);
    font-size: 10px;
    text-align: center;
    padding: 6px;
  }
  .phone.on {
    background: #fff;
    border-color: var(--wave-low);
    color: #333;
  }
  .qr {
    width: 60px;
    height: 60px;
  }
  .qr :global(svg) {
    width: 100%;
    height: 100%;
  }
  .url {
    font-family: "Cascadia Mono", Consolas, monospace;
    font-size: 11.5px;
    color: var(--wave-high);
    word-break: break-all;
    user-select: all;
  }

  .party-how {
    margin: 0;
    padding-left: 16px;
    font-size: 11.5px;
    line-height: 1.5;
    color: color-mix(in srgb, var(--wave-high) 75%, transparent);
  }

  /* Last.fm */
  .lf {
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: var(--wave-high);
    font-size: 12.5px;
  }
  .lf p {
    margin: 0;
    line-height: 1.45;
  }
  .lf input {
    height: 32px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid color-mix(in srgb, var(--wave-high) 25%, transparent);
    background: transparent;
    color: var(--wave-high);
    outline: none;
  }
  .lf .link {
    font-size: 12px;
    color: var(--wave-low);
    text-decoration: underline;
  }
  .lf-help {
    color: color-mix(in srgb, var(--wave-high) 75%, transparent);
  }
  .lf-user {
    display: flex;
    align-items: baseline;
    gap: 8px;
    font-size: 15px;
  }
  .lf-user small,
  .lf-pend {
    font-size: 11.5px;
    color: color-mix(in srgb, var(--wave-high) 65%, transparent);
  }
  .lf-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #d51007;
    align-self: center;
  }
  .upd {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--wave-high);
    padding: 10px 0;
  }
  .upd-v {
    font-family: "Cascadia Mono", Consolas, monospace;
    font-size: 22px;
  }
  .upd-new {
    font-family: "Cascadia Mono", Consolas, monospace;
    font-size: 18px;
    color: var(--wave-low);
  }
  .upd small {
    color: color-mix(in srgb, var(--wave-high) 65%, transparent);
  }

  /* Discord */
  .dc {
    background: #232428;
    color: #dbdee1;
    border-radius: 8px;
    padding: 10px 12px;
    margin: 4px 0;
    transition: opacity 0.3s;
  }
  .dc.off {
    opacity: 0.5;
  }
  .dc-k {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .dc-row {
    display: flex;
    gap: 10px;
    margin-top: 8px;
    align-items: center;
  }
  .dc-t {
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-size: 12px;
  }
  .dc-t b,
  .dc-t small {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dc-t b {
    font-size: 13px;
    color: #f2f3f5;
  }
  .dc-t small {
    color: #b5bac1;
  }
  .dc-status {
    display: block;
    margin-top: 8px;
    font-size: 11px;
    color: #b5bac1;
  }
  .dc-status.ok {
    color: #23a55a;
  }
  .dc-setup {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 8px;
  }
  .dc-setup input {
    height: 32px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid color-mix(in srgb, var(--wave-high) 25%, transparent);
    background: transparent;
    color: var(--wave-high);
    outline: none;
  }
  .dc-setup .link {
    align-self: flex-start;
    font-size: 12px;
    color: var(--wave-low);
    text-decoration: underline;
  }
  .dc-setup ol {
    margin: 0;
    padding-left: 18px;
    font-size: 12px;
    line-height: 1.5;
    color: color-mix(in srgb, var(--wave-high) 75%, transparent);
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
  .btns {
    flex-wrap: wrap;
    display: flex;
    gap: 8px;
  }
  .error {
    color: #e5484d;
    font-size: 12px;
  }
</style>
