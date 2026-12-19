<script lang="ts">
 import {onMount} from "svelte";
 import {invoke} from "@tauri-apps/api/core";
 import {library,albumKey} from "../library.svelte";
 import {nav} from "../nav.svelte";
 import {ui} from "../ui.svelte";
 import {player} from "../player.svelte";
 import {stats} from "../stats.svelte";
 import {studio} from "../studio.svelte";
 import {energy} from "../energy";
 import {keyName} from "../dj/keys";
 import {autodj} from "../dj/autodj.svelte";
 import {DEMO} from "../demo";
 import {t} from "../i18n.svelte";
 import {norm,type Track} from "../api";
 import TrackList from "../TrackList.svelte";
 import Card from "../Card.svelte";
 let {genre}:{genre?:string}=$props();
 type Labels=Record<string,{mood:string;occasion:string}>;
 let labels=$state.raw<Labels>({}),ready=$state(false);
 onMount(()=>{stats.load();(async()=>{
   try{labels=JSON.parse(DEMO?localStorage.getItem("labels")||"{}":await invoke<string>("music_labels",{value:null}));ready=true}
   catch(e){player.flash(String(e))}
 })()});
 const groups=$derived.by(()=>{
   const map=new Map<string,{name:string;rows:Track[]}>();
   for(const row of library.tracks){
     const names=(row.genre||"").split(/[;|/>]/).map(v=>v.trim()).filter(Boolean);
     const seen=new Set<string>();
     for(const raw of names.length?names:["Sin género"]){
       const name=/^regga?e?ton$/i.test(norm(raw))?"Reguetón":raw[0].toUpperCase()+raw.slice(1);
       const k=norm(name);
       if(seen.has(k))continue;seen.add(k);
       if(!map.has(k))map.set(k,{name,rows:[]});
       map.get(k)!.rows.push(row);
     }
   }
   return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name))
 });
 const base=$derived(genre==="*"?library.tracks:groups.find(g=>g.name===genre)?.rows??[]);
 let decade=$state(""),power=$state(""),tone=$state(""),mood=$state(""),occasion=$state("");
 let min=$state<number>(),max=$state<number>(),tab=$state(0),edit=$state(false),target=$state(0),a=$state(""),b=$state(""),busy=$state(false);
 const unique=(v:string[])=>[...new Set(v.filter(Boolean))].sort();
 const era=(x:Track)=>x.year?String(Math.floor(x.year/10)*10):"";
 const level=(x:Track)=>{const e=energy(x);return e==null?"":e<35?"Baja":e<68?"Moderada":"Alta"};
 const rows=$derived.by(()=>{
   void studio.analyzed;
   return base.filter(x=>(!decade||era(x)===decade)&&(!tone||x.musicKey===tone)&&(!power||level(x)===power)
    &&(!mood||labels[x.path]?.mood===mood)&&(!occasion||labels[x.path]?.occasion===occasion)
    &&(min==null||x.bpm!=null&&x.bpm>=min)&&(max==null||x.bpm!=null&&x.bpm<=max))
 });
 const seconds=$derived(Math.round(rows.reduce((sum,x)=>sum+x.duration,0)));
 const albums=$derived([...new Map(rows.map(x=>[albumKey(x),x])).values()]);
 const artists=$derived(unique(rows.map(x=>x.albumArtist||x.artist)));
 const count=(x:Track)=>stats.counts.get(x.id)||0;
 const top=$derived(rows.filter(count).sort((a,b)=>count(b)-count(a)).slice(0,10));
 const chosen=$derived(target?rows.filter(x=>x.id===target):rows);
 function select(id:number){
   target=id;const item=rows.find(x=>x.id===id);
   a=item?labels[item.path]?.mood||"":"";b=item?labels[item.path]?.occasion||"":"";
 }
 async function save(){
   busy=true;
   try{
     const next={...labels};
     for(const row of chosen)next[row.path]={mood:a.trim()||(!target?labels[row.path]?.mood||"":""),
       occasion:b.trim()||(!target?labels[row.path]?.occasion||"":"")};
     const value=JSON.stringify(next);
     if(DEMO)localStorage.setItem("labels",value);else await invoke("music_labels",{value});
     labels=next;edit=false;
   }catch(e){player.flash(String(e))}finally{busy=false}
 }
</script>
<div class="view">
 {#if !genre}
 <div class="bar"><h1>{t("nav.genres")}</h1><button class="btn" onclick={()=>nav.go({name:"genres",genre:"*"})}>Explorar toda la música</button></div>
 <div class="tiles">
 {#each groups as g}
   <button class="tile" style="--h:{[...g.name].reduce((v,x)=>(v*31+x.charCodeAt(0))%360,7)}" onclick={()=>nav.go({name:"genres",genre:g.name})}>
    <strong>{g.name}</strong><span>{g.rows.length} canciones</span>
   </button>
 {:else}<p>Agrega música a tu biblioteca para explorar géneros.</p>{/each}
 </div>
 {:else}
 <button class="back" onclick={()=>nav.go({name:"genres"})}>‹ {t("nav.genres")}</button>
 <h1>{genre==="*"?"Toda la música":genre}</h1>
 <p>{rows.length} canciones · {artists.length} artistas · {albums.length} álbumes · {Math.floor(seconds/3600)} h {Math.floor(seconds/60)%60} min {seconds%60} s</p>
 <div class="bar">
   <select aria-label="Década" bind:value={decade}><option value="">Década</option>{#each unique(base.map(era)) as d}<option>{d}</option>{/each}</select>
   <select aria-label="Energía" bind:value={power}><option value="">Energía</option><option>Baja</option><option>Moderada</option><option>Alta</option></select>
   <select aria-label="Tonalidad" bind:value={tone}><option value="">Tonalidad</option>{#each unique(base.map(x=>x.musicKey||"")) as k}<option value={k}>{keyName(k)}</option>{/each}</select>
   <select aria-label="Ánimo" bind:value={mood}><option value="">Ánimo</option>{#each unique(base.map(x=>labels[x.path]?.mood)) as m}<option>{m}</option>{/each}</select>
   <select aria-label="Ocasión" bind:value={occasion}><option value="">Ocasión</option>{#each unique(base.map(x=>labels[x.path]?.occasion)) as o}<option>{o}</option>{/each}</select>
   <input type="number" placeholder="BPM mín." min="0" bind:value={min}/><input type="number" placeholder="BPM máx." min="0" bind:value={max}/>
   <button onclick={()=>{decade=power=tone=mood=occasion="";min=max=undefined}}>Limpiar</button>
 </div>
 <div class="bar">
   <button class="btn primary" disabled={rows.length<2} onclick={()=>{autodj.startSelection(rows);nav.go({name:"dj"})}}>Mezcla automática</button>
   <button class="btn" disabled={!rows.length} onclick={()=>{player.playList(rows);nav.go({name:"party"})}}>Fiesta</button>
   <button class="btn" disabled={!rows.length} onclick={()=>{select(0);edit=!edit}}>Clasificar</button>
 </div>
 {#if edit}
 <div class="bar">
  <select aria-label="Selección" value={target} onchange={e=>select(+e.currentTarget.value)}><option value="0">Todos los resultados ({rows.length})</option>{#each rows as x}<option value={x.id}>{x.title} · {x.artist}</option>{/each}</select>
  <button class="btn" disabled={!chosen.length} onclick={()=>ui.editing=chosen}>Editar géneros y etiquetas</button>
  <input placeholder="Ánimo" bind:value={a}/><input placeholder="Ocasión" bind:value={b}/>
  <button class="btn" disabled={!ready||busy||!chosen.length} onclick={save}>Guardar ánimo y ocasión</button>
 </div>
 {/if}
 <div class="bar">{#each ["Canciones","Más escuchadas","Artistas","Álbumes"] as item,i}<button class:selected={tab===i} onclick={()=>tab=i}>{item}</button>{/each}</div>
 {#if !rows.length}<p>Sin coincidencias. Para filtrar por energía, BPM o tonalidad, analiza la biblioteca en Ajustes.</p>
 {:else if tab<2}
   {#if tab===1&&!top.length}<p>Aún no hay reproducciones.</p>{:else}<TrackList tracks={tab?top:rows}/>{/if}
 {:else}
 <div class="tiles small">
 {#if tab===2}
   {#each artists as artist}{@const tracks=rows.filter(x=>(x.albumArtist||x.artist)===artist)}<Card title={artist} subtitle={tracks.length+" canciones"} cover={tracks[0].cover} {tracks} onopen={()=>nav.go({name:"artist",artist})}/>{/each}
 {:else}
   {#each albums as x}<Card title={x.album} subtitle={x.albumArtist} cover={x.cover} tracks={rows.filter(r=>albumKey(r)===albumKey(x))} onopen={()=>nav.go({name:"album",key:albumKey(x)})}/>{/each}
 {/if}
 </div>
 {/if}
 {/if}
</div>
<style>
 .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(214px,1fr));gap:17px}
 .small{grid-template-columns:repeat(auto-fill,minmax(148px,1fr))}
 .tile{isolation:isolate;position:relative;overflow:hidden;display:grid;text-align:left;align-content:end;gap:6px;padding:22px;min-height:148px;color:white;background:linear-gradient(38deg,hsl(var(--h) 58% 21%),hsl(calc(var(--h) + 36) 62% 52%));border-radius:18px;transition:transform .2s}
 .tile:hover{transform:translateY(-3px)}
 .tile:before{content:"";position:absolute;right:-18%;top:-48%;width:85%;aspect-ratio:1;background:repeating-radial-gradient(circle,transparent 0 8px,#fff4 9px 10px);border-radius:50%;z-index:-1}
 strong{font-size:23px;letter-spacing:-.03em;overflow-wrap:anywhere}
 .bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:16px 0}
 h1{margin-right:auto}p,.back{color:var(--text-2);margin:10px 0}
 .bar button:not(.btn){padding:8px;font-weight:600}
 .selected{border-bottom:2px solid var(--accent)}
 input,select{max-width:280px;padding:8px;border-radius:9px;background:var(--hover);color:inherit}
 input{width:120px}input[type=number]{width:102px}
</style>
