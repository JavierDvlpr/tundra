<script lang="ts">
  import qrcode from "qrcode-generator";
  import { t } from "../i18n.svelte";
  import { player } from "../player.svelte";
  import { prefs } from "../prefs.svelte";
  import { integrations } from "../integrations.svelte";
  import { presentation } from "../lyrics/profile.svelte";
  import { ui } from "../ui.svelte";
  import Cover from "../Cover.svelte";
  import { local as l } from "../locale";
  import Icon from "../Icon.svelte";

  const on = $derived(prefs.party && prefs.remote);
  const url = $derived(on ? (integrations.remoteInfo?.guestUrl ?? "") : "");
  const qr = $derived.by(() => {
    if (!url) return "";
    const q = qrcode(0, "M");
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  });
  const guestIds = $derived(new Set(integrations.partyLog.map((x) => x.track.id)));
  const upNext = $derived(player.upNext.slice(0, 8));
  let big = $state(false);

  function toggle() {
    if (on) prefs.party = false;
    else {
      prefs.remote = true;
      prefs.party = true;
    }
  }
  const ago = (ts: number) => {
    const m = Math.round((Date.now() - ts) / 60000);
    return m < 1 ? t("party.justNow") : `${m} min`;
  };
</script>

<div class="view party">
  <header class="ph">
    <div>
      {#if on}<span class="kicker">{t("party.live")}</span>{/if}
      <h1 class="view-title">{t("nav.party")}</h1>
      <p class="intro">{t("party.intro")}</p>
    </div>
    <button class="sing" disabled={!player.current} title={l("Reproduce una canción para cantar","Play a track to sing")} onclick={()=>{presentation.patch({mode:"karaoke"});ui.lyrics=true}}>Karaoke</button>
    <button class="go" class:on onclick={toggle}>{on ? t("party.stop") : t("party.start")}</button>
  </header>

  <div class="grid">
    <section class="qr-card" class:off={!on}>
      {#if qr}
        <button class="qr" onclick={() => (big = true)} title={t("party.fullscreen")}>{@html qr}</button>
        <code>{url}</code>
      {:else}
        <div class="qr placeholder"><Icon name="party" size={56} stroke={1.4} /></div>
      {/if}
      <p class="small">{t("party.wifi")}</p>
      <p class="small muted">{t("party.firewall")}</p>
      {#if integrations.remoteError}<p class="error">{integrations.remoteError}</p>{/if}
    </section>

    <section class="col">
      <h2>{t("party.nowPlaying")}</h2>
      {#if player.current}
        <div class="now">
          <Cover src={player.current.cover} size={72} radius={8} />
          <div class="tx">
            <b>{player.current.title}</b>
            <span>{player.current.artist}</span>
          </div>
          <button class="icon-btn" onclick={() => (ui.nowPlaying = true)} title={t("np.open")}><Icon name="expand" size={18} /></button>
        </div>
      {:else}
        <p class="muted">{t("lyrics.nothing")}</p>
      {/if}

      <h2>{t("party.upNext")}</h2>
      {#if on}<p class="small">{l("Voten desde el QR · un voto por pista y dirección IP","Scan to vote · one vote per track and IP")}</p>{/if}
      {#if upNext.length}
        <ol class="list">
          {#each upNext as it (it.uid)}
            <li class:guest={guestIds.has(it.track.id)}>
              <Cover src={it.track.cover} size={36} radius={4} />
              <span class="tx"><b>{it.track.title}</b><small>{it.track.artist}</small></span>
              {#if on}<strong class="votes">↑ {integrations.votes[it.uid]??0}</strong>{/if}
              {#if guestIds.has(it.track.id)}<span class="tag"><Icon name="phone" size={12} /></span>{/if}
            </li>
          {/each}
        </ol>
      {:else}
        <p class="muted">{t("queue.empty")}</p>
      {/if}
    </section>

    <section class="col">
      <h2>{t("party.log")} <small>{integrations.partyLog.length} {t("party.guests")}</small></h2>
      {#if integrations.partyLog.length}
        <ul class="list">
          {#each integrations.partyLog as e, i (i)}
            <li>
              <Cover src={e.track.cover} size={36} radius={4} />
              <span class="tx"><b>{e.track.title}</b><small>{e.track.artist}</small></span>
              <small class="muted">{ago(e.at)}</small>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="muted">{t("party.logEmpty")}</p>
      {/if}
    </section>
  </div>
</div>

{#if big && qr}
  <button class="big" onclick={() => (big = false)} aria-label={t("common.close")}>
    <div class="big-qr">{@html qr}</div>
    <p>{t("party.intro")}</p>
  </button>
{/if}

<style>
  .party {container-type:inline-size;min-height:100%;--text:#f8f6ff;--text-2:#ccc7ed;--muted:#b6afd6;--accent:#6ef5d7;--surface-2:#171431cc;--line:#ffffff21;--hover:#ffffff16;--play-bg:#79f4d7;--play-fg:#081d24;color:var(--text);background:radial-gradient(ellipse at 5% 0%,#672972,transparent 52%),radial-gradient(ellipse at 96% 75%,#104567,transparent 56%),#100d21;background-size:140% 140%;animation:partyGlow 14s ease-in-out infinite alternate}
  @keyframes partyGlow {to{background-position:100% 100%}}
  @media(prefers-reduced-motion:reduce){.party{animation:none}}
  .party .ph {align-items:center;flex-wrap:wrap;padding-top:14px}
  .ph>div {flex:1;min-width:210px}
  .sing {padding:12px 22px;border:1px solid #ffffff60;border-radius:26px;font-weight:700}
  .sing:disabled {opacity:.5}
  .votes {color:var(--accent);white-space:nowrap}
  .party section {border:1px solid var(--line);backdrop-filter:blur(14px)}

  .ph {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 22px;
  }
  .kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .ph .view-title {
    margin: 4px 0 6px;
  }
  .intro {
    margin: 0;
    max-width: 620px;
    color: var(--text-2);
    line-height: 1.5;
  }
  .go {
    flex: none;
    padding: 13px 26px;
    border-radius: 26px;
    font-weight: 800;
    font-size: 15px;
    background: var(--play-bg);
    color: var(--play-fg);
    transition: transform 0.15s;
  }
  .go:hover {
    transform: scale(1.04);
  }
  .go.on {
    background: var(--hover);
    color: var(--text);
  }
  .grid {
    display: grid;
    grid-template-columns: minmax(260px, 340px) minmax(0, 1fr) minmax(0, 1fr);
    gap: 16px;
    padding-bottom: 24px;
  }
  @container (max-width: 930px) {
    .grid {
      grid-template-columns: 1fr 1fr;
    }
    .qr-card {
      grid-row: span 2;
    }
  }
  section {
    background: var(--surface-2);
    border-radius: 14px;
    padding: 18px;
    min-width: 0;
  }
  .qr-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    text-align: center;
  }
  .qr {
    width: 100%;
    aspect-ratio: 1;
    background: #fff;
    border-radius: 12px;
    padding: 8px;
    display: grid;
    place-items: center;
  }
  .qr :global(svg) {
    width: 100%;
    height: 100%;
  }
  .qr.placeholder {
    background: var(--hover);
    color: var(--muted);
  }
  code {
    font-family: "Cascadia Mono", Consolas, monospace;
    font-size: 12px;
    color: var(--text-2);
    word-break: break-all;
    user-select: all;
  }
  .small {
    margin: 0;
    font-size: 12.5px;
    color: var(--text-2);
  }
  .muted {
    color: var(--muted);
    font-size: 13px;
  }
  h2 {
    font-size: 13px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-2);
    margin: 0 0 12px;
  }
  h2:not(:first-child) {
    margin-top: 22px;
  }
  h2 small {
    text-transform: none;
    letter-spacing: 0;
    font-weight: 500;
    color: var(--muted);
    margin-left: 6px;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .tx {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .tx b,
  .tx small,
  .tx span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .now .tx b {
    font-size: 17px;
  }
  .tx small,
  .now .tx span {
    color: var(--text-2);
    font-size: 12.5px;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .list li {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 13.5px;
  }
  .tag {
    color: var(--accent);
    display: grid;
  }
  .error {
    color: #e5484d;
    font-size: 12px;
  }
  .big {
    position: fixed;
    inset: 0;
    z-index: 260;
    background: rgba(0, 0, 0, 0.85);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 20px;
    color: #fff;
    cursor: zoom-out;
  }
  .big-qr {
    width: min(70vh, 80vw);
    aspect-ratio: 1;
    background: #fff;
    border-radius: 18px;
    padding: 14px;
  }
  .big-qr :global(svg) {
    width: 100%;
    height: 100%;
  }
  .big p {
    max-width: 560px;
    text-align: center;
    font-size: 16px;
    margin: 0;
  }
  @container (max-width:580px) {
    .grid {grid-template-columns:minmax(0,1fr)}
    .qr-card {grid-row:auto}
  }
</style>
