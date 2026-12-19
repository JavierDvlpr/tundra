<script lang="ts">
  import { studio,parseExtension } from "./studio.svelte";
  import { local as l } from "./locale";
  import { library } from "./library.svelte";
  import { energy } from "./energy";
  import { ui } from "./ui.svelte";
  import { player } from "./player.svelte";
  import { t } from "./i18n.svelte";
  let error=$state("");
  let input:HTMLInputElement;
  let q=$state("");
  let missing=$state(false);
  const rows=$derived(library.tracks.filter(x=>(!missing || !x.cover || x.artist===t("unknown.artist") || x.album===t("unknown.album")) && (x.title+" "+x.artist).toLowerCase().includes(q.toLowerCase())).slice(0,50));
  const measured=$derived.by(()=>{void studio.analyzed;return rows.map(x=>energy(x))});
  async function add(file?:File){
    if(!file)return;
    try{
      if(file.size>8192)throw Error();
      const x=parseExtension(await file.text());
      if(studio.extensions.some(v=>v.title===x.title))throw Error();
      studio.install([...studio.extensions,x]);error="";
    }catch{error=l("Lista inválida o nombre repetido","Invalid list or duplicate name")}
    input.value="";
  }
</script>
<details>
  <summary>{l("Análisis local y revisión de etiquetas","Local analysis and tag review")}</summary>
  <p>{l("Calcula BPM, tonalidad y energía aproximada sin subir audio. Omite pistas de más de 20 minutos.","Estimate BPM, key and energy without uploading audio. Skips tracks over 20 minutes.")}</p>
  <div class="tools">
    <button class="btn" disabled={studio.running&&studio.cancelling} onclick={()=>{if(studio.running)studio.cancelling=true;else studio.scan()}}>{studio.running?l("Detener","Stop"):l("Analizar pendientes","Analyze pending")}</button>
    <span>{studio.done}/{studio.total} · {studio.errors} {l("omitidas","skipped")} {studio.current}</span>
    <input type="search" placeholder={l("Buscar para revisar","Find a track")} bind:value={q}/>
    <label><input type="checkbox" bind:checked={missing}/>{l("Datos incompletos","Missing info")}</label>
  </div>
  <div class="songs">
    {#each rows as x,i (x.id)}
      <div class="track"><span>{x.title} · {x.artist}</span><small>{x.bpm?.toFixed(0)??"–"} BPM · {x.musicKey??"–"} · {measured[i]??"–"}/100</small>
        <button class="btn" onclick={()=>ui.editing=[x]}>{l("Revisar","Review")}</button></div>
    {/each}
  </div>
</details>
<details>
  <summary>{l("Extensiones de listas locales","Local playlist extensions")}</summary>
  <p>{l("Instala reglas JSON de la comunidad. Se ejecutan localmente y aparecen en Inicio.","Install community JSON rules. They run locally and appear on Home.")}</p>
  <button class="btn" onclick={()=>input.click()}>{l("Instalar JSON","Install JSON")}</button>
  <input hidden type="file" accept=".json" bind:this={input} onchange={()=>add(input.files?.[0])}/>
  <span role="status">{error}</span>
  {#each studio.extensions as x}
    <div class="track"><span>{x.title}</span><button class="btn" onclick={()=>player.playList(studio.tracks(x))}>{l("Reproducir","Play")}</button>
      <button class="btn" onclick={()=>studio.install(studio.extensions.filter(v=>v!==x))}>{l("Retirar","Remove")}</button></div>
  {/each}
</details>
<style>
  details {border-bottom:1px solid var(--line);padding:15px 0}
  summary {font-weight:600;cursor:pointer}
  p,small {color:var(--text-2)}
  .tools,.track {display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:6px 0}
  .track span {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .songs {max-height:245px;overflow:auto}
  input[type=search] {background:var(--surface-2);border:1px solid var(--line);padding:6px;border-radius:6px}
</style>
