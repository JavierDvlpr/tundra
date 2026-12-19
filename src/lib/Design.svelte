<script lang="ts">
  import { nav } from "./nav.svelte";
  import Toggle from "./controls/Toggle.svelte";
  import { themes, THEMES, readTheme } from "./themes.svelte";
  import { t, type Key } from "./i18n.svelte";
  import { local as l } from "./locale";
  import { api } from "./api";
  import { DEMO } from "./demo";
  import { save } from "@tauri-apps/plugin-dialog";
  const d = $derived(themes.design);
  let status = $state("");
  let input: HTMLInputElement;
  let name = $state(themes.design.custom?.name ?? "Tundra Studio");

  const colors = ["bg","surface","surface2","text","text2","accent","playBg","playFg"] as const;
  function paint(key: typeof colors[number], color: string) {
    const th = {...themes.active, id:"custom", name:name.trim() || "Studio", [key]:color};
    if (key === "accent") th.accentStrong = color;
    if (key === "bg") th.dark = parseInt(color.slice(1,3),16)*.3+parseInt(color.slice(3,5),16)*.59+parseInt(color.slice(5),16)*.11<128;
    themes.update({custom:th});
    themes.set("custom");
  }
  async function share() {
    try {
      const json = JSON.stringify({format:"tundra-theme-1",theme:{...themes.active,name:name.trim() || "Studio"},radius:themes.radius,compact:themes.compact,glass:themes.chosen==="crystal" || (themes.chosen==="custom"&&d.glass),immersive:themes.chosen==="immersive"},null,2);
      if (DEMO) {
        const a=document.createElement("a"); a.download="tundra-theme.json"; a.href=URL.createObjectURL(new Blob([json],{type:"application/json"})); a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      } else {
        const path=await save({defaultPath:"tundra-theme.json",filters:[{name:"JSON",extensions:["json"]}]});
        if (!path) return;
        await api.saveFile(path,new TextEncoder().encode(json));
      }
      status=l("Tema exportado","Theme exported");
    } catch(e){status=String(e)}
  }
  async function load(file?: File) {
    if (!file) return;
    try {
      if(file.size>32768) throw Error();
      const x=JSON.parse(await file.text());
      if(x.format!=="tundra-theme-1" || !Number.isInteger(x.radius) || x.radius<0 || x.radius>20 ||
        [x.compact,x.glass,x.immersive].some(v=>typeof v!=="boolean")) throw Error();
      const custom=readTheme(x.theme);
      name=custom.name;
      themes.update({custom,glass:x.glass});
      themes.layout(x.compact,x.radius); themes.set(x.immersive?"immersive":"custom");
      status=custom.name;
    }catch{status=l("Tema JSON inválido","Invalid theme JSON")}
    input.value="";
  }
  const palette=$derived(themes.active);
</script>
<div class="view studio">
  <button class="back" onclick={()=>nav.go({name:"appearance"})}>‹ {t("look.title")}</button>
  <header>
    <h1>{l("Estudio de temas","Theme studio")}</h1>
    <button class="btn" onclick={()=>input.click()}>{l("Importar JSON","Import JSON")}</button>
    <input hidden type="file" accept=".json" bind:this={input} onchange={()=>load(input.files?.[0])}/>
    <button class="btn primary" onclick={share}>{l("Exportar JSON","Export JSON")}</button>
  </header>
  <div class="work">
    <div>
      <div class="preview" style:background={palette.bg} style:color={palette.text}>
        <div class="rail" style:background={palette.surface}><b>Tundra</b>
          {#each [t("nav.home"),t("nav.songs"),t("nav.albums"),t("nav.artists")] as label,i}
            <span style:color={i?palette.text2:palette.accentStrong}>{label}</span>
          {/each}
        </div>
        <div class="panel" style:background={palette.surface}>
          <strong>{name}</strong>
          <div class="land" style:background={"linear-gradient(135deg,"+palette.accent+","+palette.screen+")"}>
            <svg viewBox="0 0 320 110" preserveAspectRatio="none" aria-hidden="true">
              <path fill="#ffffff46" d="M0 87 85 32 146 75 206 14 320 90V110H0Z"/>
              <path fill="#ffffff87" d="M0 98 110 62 165 93 267 41 320 77V110H0Z"/>
            </svg>
          </div>
          <div class="playing" style:background={palette.surface2}><div><b>Horizonte</b><small style:color={palette.text2}>Aurora Vale</small></div>
            <span style:background={palette.playBg} style:color={palette.playFg}>▶</span>
          </div>
        </div>
      </div>
      <label class="name">{l("Nombre del tema","Theme name")}
        <input maxlength="48" bind:value={name} onchange={()=>paint("text",palette.text)}/>
      </label>
      <div role="status">{status || l("Los cambios se guardan en tu tema personalizado.","Changes are saved to your custom theme.")}</div>
    </div>
    <section>
      <h2>{l("Paleta","Palette")}</h2>
      {#each colors as k,i}
        <label class="swatch">
          <input type="color" value={palette[k]} oninput={e=>paint(k,e.currentTarget.value)}/>
          {l(["Fondo","Panel","Tarjetas","Texto","Secundario","Acento","Botón","Símbolo"][i],["Background","Panel","Cards","Text","Secondary","Accent","Button","Symbol"][i])}
          <code>{palette[k].toUpperCase()}</code>
        </label>
      {/each}
    </section>
  </div>
  <div class="schedule">
    <h2>{l("Temas por horario","Scheduled themes")}</h2>
    <Toggle label={l("Activar horario","Schedule")} checked={d.schedule} onchange={v=>themes.update({schedule:v})}/>
  </div>
  {#if d.schedule}
    <div class="schedule">
      {#each ["day","night"] as period,i}
        {@const key=i?"night":"day"}
        {@const hour=i?"dusk":"dawn"}
        <label>{i?l("Noche","Night"):l("Día","Day")}
          <input type="time" value={d[hour]} onchange={e=>{if(e.currentTarget.value) themes.update({[hour]:e.currentTarget.value})}}/>
          <select value={d[key]} onchange={e=>themes.update({[key]:e.currentTarget.value})}>
            {#each THEMES as th}<option value={th.id}>{t(`theme.${th.id}` as Key)}</option>{/each}
            {#if d.custom}<option value="custom">{d.custom.name}</option>{/if}
          </select>
        </label>
      {/each}
      <small>{l("Elegir un tema manualmente desactiva el horario.","Choosing a theme manually disables scheduling.")}</small>
    </div>
  {/if}
</div>
<style>
  .back {color:var(--text-2);font-weight:600;padding:6px 0}
  header,.playing,.schedule,label {display:flex;align-items:center;gap:12px}
  header,.schedule {flex-wrap:wrap;margin:12px 0 22px}
  h1 {margin-right:auto;font-size:27px}
  h2 {font-size:17px;margin:0 0 10px}
  .schedule h2 {margin:0}
  .work {display:grid;grid-template-columns:minmax(0,1.45fr) minmax(270px,1fr);gap:32px;border-block:1px solid var(--line);padding:22px 0;margin-bottom:22px}
  .preview {display:grid;grid-template-columns:26% 1fr;gap:6px;padding:10px;border-radius:16px;border:1px solid var(--line);box-shadow:0 12px 30px #0001}
  .rail,.panel {display:flex;flex-direction:column;gap:14px;border-radius:var(--radius);padding:16px;min-width:0}
  .rail {font-size:12px;overflow:hidden}
  .panel strong {font-size:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .land {height:140px;overflow:hidden;border-radius:var(--radius)}
  svg {width:100%;height:100%}
  .playing {justify-content:space-between;border-radius:var(--radius);padding:10px}
  .playing span {display:grid;place-items:center;width:32px;height:32px;border-radius:50%}
  .name {margin:24px 0 10px;font-weight:600;flex-wrap:wrap}
  .name input {flex:1;min-width:100px}
  small,[role=status],code {display:block;color:var(--text-2);font-size:12px}
  .swatch {padding:7px 0;border-bottom:1px solid var(--line);cursor:pointer}
  code {margin-left:auto}
  input {font:inherit;color:var(--text);border-radius:8px;border:1px solid var(--line);padding:7px;background:var(--surface-2)}
  input[type=color] {width:30px;height:30px;padding:0;cursor:pointer;overflow:hidden}
  input::-webkit-color-swatch-wrapper {padding:0}
  input::-webkit-color-swatch {border:none}
  @container(max-width:730px){.work{grid-template-columns:1fr}}
</style>
