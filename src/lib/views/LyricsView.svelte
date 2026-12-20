<script lang="ts">
  import { t, i18n } from "../i18n.svelte";
  import { api, fileUrl, type Lyrics } from "../api";
  import { player } from "../player.svelte";
  import { prefs } from "../prefs.svelte";
  import { themes } from "../themes.svelte";
  import { ui } from "../ui.svelte";
  import { backdropFor, coverHsl } from "../covercolor";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";
  import { DEMO } from "../demo";

  import { local as l } from "../locale";
  import Stage from "../lyrics/Stage.svelte";
  import { session } from "../lyrics/session.svelte";
  import { presentation as p, modes, label, type Mode } from "../lyrics/profile.svelte";
  import { parseLrc } from "../lyrics/parser";
  const cfg=$derived(p.settings), track=$derived(player.current), lyrics=$derived(session.lyrics), lines=$derived(session.lines), offset=$derived(session.offset);
  let panel=$state(false), name=$state("");
  let hsl=$state<[number,number,number]|null>(null);
  const hue=$derived(cfg.colors?hsl?.[0]??211:211);
  function closeLyrics(){if(panel)panel=false;else ui.lyrics=false}
  $effect(()=>{void track?.id;mode="view"});
  let mode = $state<"view" | "edit" | "tap">("view");
  let draft = $state("");
  let saving = $state(false);
  let tapLines = $state<string[]>([]);
  let wordRows = $state<string[][]>([]);
  let taps = $state<number[]>([]);

  $effect(() => {
    const src = track?.cover;
    hsl = null;
    let alive=true;
    if (src) coverHsl(fileUrl(src)).then((c) => { if(alive) hsl=c; });
    return ()=>{alive=false};
  });

  const secs=(v:number)=>Math.abs(v).toLocaleString(i18n.lang,{minimumFractionDigits:1,maximumFractionDigits:2});
  const offsetText=$derived(
    offset===0?l("Sin ajuste: la letra usa los tiempos del archivo","No adjustment: lyrics use the file's timing")
    :offset>0?l(`La letra aparece ${secs(offset)} s más tarde`,`Lyrics show ${secs(offset)} s later`)
    :l(`La letra aparece ${secs(offset)} s más temprano`,`Lyrics show ${secs(offset)} s earlier`));

  /** Texto de la letra sin tiempos, para editarla o sincronizarla. */
  function plainText(): string {
    if (lyrics?.synced) return parseLrc(lyrics.synced).map((l) => l.text).join("\n");
    return lyrics?.plain ?? "";
  }

  function startEdit() {
    draft = lyrics?.synced ?? lyrics?.plain ?? "";
    mode = "edit";
  }

  function searchWeb() {
    const tr = track;
    if (!tr) return;
    const q = encodeURIComponent(`${tr.artist} ${tr.title} ${t("lyrics.searchWord")}`);
    api.openLink(`https://www.google.com/search?q=${q}`).catch(() => {});
  }

  async function save(text: string) {
    const tr = track;
    if (!tr) return;
    saving = true;
    try {
      if(player.current?.id!==tr.id)return;
      const result = DEMO ? { synced: /^\s*\[\d+:/m.test(text) ? text : null, plain: /^\s*\[\d+:/m.test(text) ? null : text, source: "manual" as const } : await api.saveLyrics(tr.id, text);
      if(player.current?.id!==tr.id)return;
      session.lyrics=result;session.offset=0;
      mode = "view";
      player.flash(t("lyrics.saved"));
    } catch (e) {
      player.flash(String(e));
    } finally {
      saving = false;
    }
  }

  /** Modo tocar: suena la canción y marcas cuándo empieza cada línea. */
  function startTap(from?: string, byWord=false) {
    const src = (from ?? plainText()).replace(/\[[^\]]*\]/g, "").replace(/<\d+:\d+(?:[.:]\d+)?>/g,"");
    tapLines = src.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    wordRows = byWord ? tapLines.map(line=>line.split(/\s+/)) : [];
    if(byWord) tapLines=wordRows.flat();
    if (!tapLines.length) return;
    taps = [];
    mode = "tap";
    player.seek(0);
    if (!player.playing) player.toggle();
  }

  function tap() {
    if (taps.length >= tapLines.length) return;
    taps = [...taps, Math.max(taps.at(-1)??0, player.playbackTime() - 0.08)];
    if (taps.length === tapLines.length) finishTap();
  }

  function undoTap() {
    if (!taps.length) return;
    const back = taps[taps.length - 1];
    taps = taps.slice(0, -1);
    player.seek(Math.max(0, back - 3));
  }

  const stamp = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s - m * 60;
    return `[${String(m).padStart(2, "0")}:${sec.toFixed(2).padStart(5, "0")}]`;
  };

  function finishTap() {
    if (wordRows.length) {
      let i=0;
      draft=wordRows.map(row=>{
        const start=stamp(taps[i]);
        return start+row.map(word=>"<"+stamp(taps[i++]).slice(1,-1)+">"+word).join(" ");
      }).join("\n");
      mode="edit";
      return;
    }
    save(tapLines.map((l, i) => `${stamp(taps[i])}${l}`).join("\n"));
  }

  function onKey(e: KeyboardEvent) {
    if (mode==="view" && session.syncing && !(e.target instanceof HTMLInputElement)) {
      if (e.key==="[" || e.key==="]" || e.key==="{" || e.key==="}") {
        e.preventDefault();e.stopImmediatePropagation();
        session.nudge(e.key==="["||e.key==="{"?-.1:.1);return;
      }
      if (e.key==="Escape") { e.stopImmediatePropagation();if(session.stretching)session.cancelStretch();else session.syncing=false;return; }
    }
    if (e.key==="Escape" && mode==="view") { e.stopImmediatePropagation();closeLyrics();return; }
    if (mode !== "tap") return;
    if (e.code === "Space" || e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if(!e.repeat) tap();
    } else if (e.key === "Backspace" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopImmediatePropagation();
      undoTap();
    } else if (e.key === "Escape") {
      e.stopImmediatePropagation();
      mode = "view";
    }
  }

  const sourceLabel = $derived(
    lyrics?.source === "lrclib" ? t("lyrics.fromLrclib") : lyrics?.source === "lrc" ? t("lyrics.fromFile") : lyrics?.source === "tag" ? t("lyrics.fromTag") : lyrics?.source === "manual" ? t("lyrics.fromManual") : "",
  );
</script>

<svelte:window onkeydowncapture={onKey} />


<section class="lyrics" class:compact={cfg.mode==="compact"&&mode==="view"} class:ambient={cfg.colors&&["immersive","canvas","visual","cinema"].includes(cfg.mode)} style="--h:{hue}">
<header>
  {#if cfg.mode!=="compact"}<strong>{track?.title}<small> {track?.artist}</small></strong>{/if}
  {#if mode==="view"}
    <select aria-label="Vista de letras" value={cfg.mode} onchange={e=>{const v=e.currentTarget.value;if(v==="floating"){e.currentTarget.value=cfg.mode;void session.float()}else p.patch({mode:v as Mode})}}>
      {#each modes as id}<option value={id}>{label(id)}</option>{/each}
      <option value="floating">{label("floating")}</option>
    </select>
    {#if lines.length}<button class="icon-btn" class:on={session.syncing} title={l("Ajustar sincronización","Adjust sync")} onclick={()=>{panel=false;session.syncing=!session.syncing;session.cancelStretch()}}><Icon name="clock" size={18}/></button>{/if}
    <button class="icon-btn" title={l("Personalizar letras","Customize lyrics")} onclick={()=>panel=!panel}><Icon name="sliders" size={18}/></button>
  {/if}
  <button class="icon-btn" aria-label="Cerrar" onclick={()=>{panel=false;ui.lyrics=false}}>✕</button>
</header>
{#if panel}
 <aside>
  <b>{l("Personalizar letras","Customize lyrics")}</b>
  <div class="preview" style="text-align:{cfg.align};font-size:{cfg.font}px;background:hsl({hue} 40% 23%)">Horizonte</div>
  <label>{cfg.font}px <input type="range" min="16" max="60" value={cfg.font} oninput={e=>p.patch({font:+e.currentTarget.value})}/></label>
  <select aria-label="Alineación" value={cfg.align} onchange={e=>p.patch({align:e.currentTarget.value})}>
   <option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option>
  </select>
  <label><input type="checkbox" checked={cfg.dim} onchange={()=>p.patch({dim:!cfg.dim})}/> Atenuar líneas inactivas</label>
  <label><input type="checkbox" checked={cfg.colors} onchange={()=>p.patch({colors:!cfg.colors})}/> Colores de la carátula</label>
  <div><input placeholder="Nombre del perfil" bind:value={name}/><button onclick={()=>{p.save(name);name=""}}>Guardar</button></div>
  {#each Object.entries(p.profiles) as [key,value]}<div><button onclick={()=>p.patch(value)}>{key}</button><button aria-label="Eliminar perfil" onclick={()=>p.drop(key)}>×</button></div>{/each}
  {#if track}
  <b>Sincronización · {sourceLabel||lyrics?.source||"Local"}</b>
  {#if lines.length}<button class="wide" onclick={()=>{panel=false;session.syncing=true}}><Icon name="clock" size={15}/> {l("Ajustar sincronización","Adjust sync")}{offset?` · ${offset>0?"+":"−"}${secs(offset)} s`:""}</button>{/if}
  <div><button onclick={()=>{panel=false;startEdit()}}>Editar</button><button onclick={()=>session.load(true)}>{t("lyrics.reload")}</button></div>
  {#if plainText()}<div><button onclick={()=>{panel=false;startTap()}}>Marcar líneas</button><button onclick={()=>{panel=false;startTap(undefined,true)}}>Marcar palabras</button></div>{/if}
  {/if}
  {#if ui.floating}<button onclick={()=>session.dismiss()}>Cerrar flotante</button>{/if}
 </aside>
{/if}
    {#if !track}
      <p class="empty-msg">{t("lyrics.nothing")}</p>
    {:else if mode === "edit"}
      <div class="editor">
        <p class="ed-help">{t("lyrics.pasteHelp")}</p>
        <div class="ed-tools">
          <button class="pill" onclick={searchWeb}><Icon name="search" size={15} /> {t("lyrics.searchWeb")}</button>
          <button
            class="pill"
            onclick={async () => {
              try {
                draft = await navigator.clipboard.readText();
              } catch {
                /* sin permiso: que use Ctrl+V */
              }
            }}><Icon name="copy" size={15} /> {t("lyrics.paste")}</button
          >
        </div>
        <textarea bind:value={draft} placeholder={t("lyrics.placeholder")} spellcheck="false"></textarea>
        <div class="ed-foot">
          <button class="pill" onclick={() => (mode = "view")}>{t("playlist.cancel")}</button>
          {#if draft.trim() && !/^\s*\[\d+:/m.test(draft)}
            <button class="pill" onclick={() => startTap(draft)} disabled={saving}><Icon name="clock" size={15} /> {t("lyrics.saveAndSync")}</button>
          {/if}
          <button class="pill primary" onclick={() => save(draft)} disabled={saving || !draft.trim()}>{t("lyrics.save")}</button>
        </div>
      </div>
    {:else if mode === "tap"}
      <div class="tap">
        <p class="tap-help">{wordRows.length?l("Pulsa Espacio al comenzar cada palabra. Al terminar, revisa los tiempos y guarda.","Press Space at the start of each word. Review the timestamps and save when finished."):t("lyrics.tapHelp")}</p>
        <div class="tap-lines">
          {#each tapLines as l, i (i)}
            {#if i >= taps.length - 2 && i <= taps.length + 3}
              <p class:done={i < taps.length} class:next={i === taps.length}>{l}</p>
            {/if}
          {/each}
        </div>
        <div class="tap-foot">
          <span class="tap-count">{taps.length} / {tapLines.length}</span>
          <button class="pill" onclick={undoTap} disabled={!taps.length}>{t("lyrics.undo")}</button>
          <button class="pill primary big" onclick={tap}>{t("lyrics.mark")}</button>
          <button class="pill" onclick={() => (mode = "view")}>{t("playlist.cancel")}</button>
        </div>
      </div>
    {:else if session.loading && !lyrics}
      <p class="empty-msg">{t("lyrics.searching")}</p>
    {:else if lyrics?.source === "instrumental"}
      <p class="empty-msg">♪ {t("lyrics.instrumental")} ♪</p>
    {:else if lines.length || lyrics?.plain}
      <Stage {hue}/>
      {#if session.syncing && lines.length}
        <div class="syncbar" role="region" aria-label={l("Ajustar sincronización","Adjust sync")}>
          {#if session.stretching}
            <p class="state">{session.pin?l("2 de 2 · Ahora toca una línea cerca del final, justo cuando la oigas","2 of 2 · Now tap a line near the end, right as you hear it"):l("1 de 2 · Toca una línea del principio justo cuando la oigas","1 of 2 · Tap a line near the start right as you hear it")}</p>
            <p class="hint">{l("Sirve cuando la letra empieza bien y al final se va atrasando (o adelantando). Tundra estira los tiempos de toda la letra.","For lyrics that start right but drift by the end. Tundra stretches the timing of the whole song.")}</p>
            <div class="row">
              {#if session.pin}<button onclick={()=>session.goNearEnd()}>{l("Saltar cerca del final","Jump near the end")}</button>{/if}
              <button onclick={()=>session.cancelStretch()}>{t("playlist.cancel")}</button>
            </div>
          {:else}
            <p class="state">{offsetText}</p>
            <p class="hint">{l("Toca la línea que estás oyendo ahora mismo y se ajusta sola. O muévela a mano:","Tap the line you're hearing right now and it fixes itself. Or move it by hand:")}</p>
            <div class="row">
              <button title={l("La letra sale antes · tecla [ · Shift+clic: 0,5 s","Lyrics show earlier · key [ · Shift+click: 0.5 s")} onclick={e=>session.nudge(e.shiftKey?-.5:-.1)}>◀ {l("Antes","Earlier")}</button>
              <button title={l("La letra sale después · tecla ] · Shift+clic: 0,5 s","Lyrics show later · key ] · Shift+click: 0.5 s")} onclick={e=>session.nudge(e.shiftKey?.5:.1)}>{l("Después","Later")} ▶</button>
              <button disabled={!offset} onclick={()=>session.setOffset(0)}>{l("Volver a 0","Reset")}</button>
              <span class="grow"></span>
              <button title={l("Para letras que empiezan bien y se desfasan al final","For lyrics that drift by the end")} onclick={()=>session.startStretch()}>{l("¿Se va desfasando?","Drifting?")}</button>
              <button class="done" onclick={()=>session.syncing=false}>{l("Listo","Done")}</button>
            </div>
          {/if}
        </div>
      {/if}
    {:else}
      <button class="empty-msg" onclick={startEdit}>{t("lyrics.pasteHelp")}</button>
    {/if}
</section>
<style>
.lyrics{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;background:var(--surface);overflow:hidden}
.lyrics.compact{position:relative;flex:0 0 clamp(280px,32%,460px);border-left:1px solid var(--border)}
.ambient{color:white;background:linear-gradient(125deg,hsl(var(--h) 48% 14%),hsl(calc(var(--h) + 42) 55% 32%),hsl(var(--h) 60% 17%));background-size:240% 240%;animation:drift 15s ease-in-out infinite alternate}
@keyframes drift{to{background-position:100% 100%}}
@media(prefers-reduced-motion:reduce){.ambient{animation:none}}
header,aside div,aside label{display:flex;align-items:center;gap:10px}
header{padding:14px 20px;justify-content:flex-end}
header strong{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
small{opacity:.68;margin-left:10px}
aside{position:absolute;right:10px;top:62px;z-index:10;max-height:calc(100% - 74px);overflow:auto;background:var(--surface);color:var(--text);width:min(346px,94%);box-shadow:0 16px 60px #0004;border-radius:18px;display:grid;gap:14px;padding:20px}
aside div{justify-content:space-between}
aside button{padding:7px 10px;background:var(--hover);border-radius:9px;overflow-wrap:anywhere}
aside input:not([type=checkbox]){min-width:0;flex:1}
aside .preview{display:block;color:white;padding:16px 10px;border-radius:12px;font-weight:700;overflow:hidden}
.empty-msg{margin:auto;padding:24px}
.icon-btn.on{background:var(--hover);color:var(--accent)}
aside .wide{display:flex;align-items:center;justify-content:center;gap:8px;font-weight:600}
.syncbar{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);width:min(680px,calc(100% - 32px));z-index:8;display:grid;gap:6px;padding:14px 18px;border-radius:16px;
  background:rgba(12,14,18,.78);color:#fff;backdrop-filter:blur(14px);box-shadow:0 18px 50px #0006;animation:rise .25s ease-out}
@keyframes rise{from{opacity:0;transform:translate(-50%,10px)}}
.syncbar .state{margin:0;font-weight:700;font-size:15px}
.syncbar .hint{margin:0;font-size:13px;opacity:.75;line-height:1.4}
.syncbar .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;align-items:center}
.syncbar .grow{flex:1}
.syncbar button{padding:8px 13px;border-radius:10px;background:#ffffff1f;font-weight:600;font-size:13.5px}
.syncbar button:hover:not(:disabled){background:#ffffff33}
.syncbar button:disabled{opacity:.4}
.syncbar .done{background:#fff;color:#111}
.editor,.tap{padding:20px;min-height:0;overflow:auto}
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 9px 16px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.14);
    font-weight: 600;
    font-size: 13.5px;
  }
  .pill:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.24);
  }
  .pill:disabled {
    opacity: 0.45;
  }
  .pill.primary {
    background: #fff;
    color: #111;
  }
  .pill.big {
    padding: 14px 34px;
    font-size: 16px;
  }
  .editor,
  .tap {
    max-width: 760px;
    margin: 0 auto;
    padding: 10px 0 30px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .ed-help,
  .tap-help {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    opacity: 0.85;
  }
  .ed-tools {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .ed-tools.center {
    justify-content: center;
    margin-top: 18px;
  }
  textarea {
    min-height: 46vh;
    resize: vertical;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(0, 0, 0, 0.22);
    color: inherit;
    padding: 14px 16px;
    font: 15px/1.6 inherit;
    font-family: inherit;
    outline: none;
  }
  textarea:focus {
    border-color: rgba(255, 255, 255, 0.5);
  }
  .ed-foot,
  .tap-foot {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    align-items: center;
  }
  .tap-foot {
    justify-content: center;
    margin-top: 10px;
  }
  .tap-count {
    font-variant-numeric: tabular-nums;
    opacity: 0.7;
    margin-right: 8px;
  }
  .tap-lines {
    min-height: 40vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 10px;
  }
  .tap-lines p {
    margin: 0;
    font-size: clamp(20px, 2.6vw, 32px);
    font-weight: 800;
    opacity: 0.35;
    transition: all 0.2s;
  }
  .tap-lines p.done {
    opacity: 0.6;
    font-size: clamp(16px, 1.8vw, 22px);
  }
  .tap-lines p.next {
    opacity: 1;
  }
  .tap-lines p.next::before {
    content: "▶ ";
    font-size: 0.6em;
    vertical-align: 0.2em;
  }
  .empty-msg {
    font-size: 22px;
    font-weight: 700;
    color: var(--text-2);
  }
  .hint {
    font-size: 14px;
    font-weight: 400;
    margin-top: 8px;
    max-width: 520px;
    line-height: 1.5;
  }
</style>