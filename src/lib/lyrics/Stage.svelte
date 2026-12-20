<script lang="ts">
  import { session as s } from "./session.svelte";
  import { presentation as profile } from "./profile.svelte";
  import {player} from "../player.svelte";
  import {local as l} from "../locale";
  import Cover from "../Cover.svelte";
  import Canvas from "./Canvas.svelte";
  import {blur} from "svelte/transition";
  import {tick} from "svelte";
  let {hue}:{hue:number}=$props();
  const cfg=$derived(profile.settings);
  const mode=$derived(cfg.mode);
  const split=$derived(mode==="immersive"||mode==="canvas");
  const active=$derived(s.index);
  const first=$derived(s.lines.find(row=>row.text.trim()));
  const wait=$derived(Math.ceil((first?.time??0)-s.clock));
  let scroll:HTMLDivElement;
  let manual=0;
  // While syncing, tapping a line means "I hear this one now" instead of seeking to it.
  const jump=(time:number)=>{manual=0;if(s.syncing)s.heardAt(time);else player.seek(Math.max(0,time))};
  $effect(()=>{
    const i=active;
    void mode;void cfg.font;
    tick().then(()=>{
      if(!scroll || Date.now()-manual<2500)return;
      const el=scroll.querySelector<HTMLElement>('[data-i="'+Math.max(0,i)+'"]');
      if(el)scroll.scrollTo({top:el.offsetTop-(scroll.clientHeight-el.clientHeight)/2,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    });
  });
</script>
<div class="stage" class:syncing={s.syncing} class:split class:compact={mode==="compact"} class:dim={cfg.dim} style="--size:{cfg.font}px;--align:{cfg.align}">
  {#if mode==="canvas"||mode==="visual"}<Canvas {hue} particles={mode==="canvas"}/>{/if}
  {#if split}
    <aside>
      <div class="art"><Cover src={player.current?.cover??null} size="100%" radius={18}/></div>
      <strong>{player.current?.title}</strong><span>{player.current?.artist}</span>
    </aside>
  {/if}
  {#if mode==="cinema" && s.lines.length}
    <div class="cinema">
      {#key s.current?.time}
        <button out:blur={{duration:220}} onclick={()=>jump(s.current?.time??0)}>{s.current?.text || "♪"}</button>
      {/key}
    </div>
  {:else if mode==="karaoke" && s.lines.length}
    <div class="sing">
      {#if wait>0}
        <strong class="count">{wait>5?"♪":wait}</strong>
        <button onclick={()=>jump(first?.time??0)}>{first?.text}</button>
      {:else}
        {#if s.lines[active-1]?.text}<button class="past" onclick={()=>jump(s.lines[active-1].time)}>{s.lines[active-1].text}</button>{/if}
        <button class="focus" onclick={()=>jump(s.active?.time??0)}>
          {#if s.current?.text}
            {#each s.words as word,i}
              {@const elapsed=s.clock-s.current.time}
              {@const end=s.words[i+1]?.at??Math.min(word.at+1,(s.current.end??s.lines[active+1]?.time??s.current.time+6)-s.current.time)}
              <span style:--fill={Math.max(0,Math.min(100,(elapsed-word.at)*100/Math.max(.08,end-word.at)))+"%"}>{word.text}</span>
            {/each}
          {:else}♪{/if}
        </button>
        {#if s.lines[active+1]}<button onclick={()=>jump(s.lines[active+1].time)}>{s.lines[active+1].text || "♪"}</button>{/if}
      {/if}
      {#if s.current?.text&&!s.current.words.length}<small>{l("Tiempos estimados","Estimated timing")}</small>{/if}
    </div>
  {:else}
    <div class="scroll" bind:this={scroll} onwheel={()=>manual=Date.now()}>
      {#if s.lines.length}
        {#each s.lines as row,i}
          <button class:active={i===active} data-i={i} onclick={()=>jump(row.time)}>{row.text||"♪"}</button>
        {/each}
      {:else}
        <div class="plain">{s.lyrics?.plain}</div>
      {/if}
    </div>
  {/if}
</div>
<style>
  .stage{position:relative;display:flex;flex:1;min-height:0;overflow:hidden;isolation:isolate}
  aside{width:42%;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:7px;position:relative;min-width:0}
  .art{width:min(82%,46vh,480px);aspect-ratio:1;box-shadow:0 22px 52px #0005;border-radius:18px;margin-bottom:17px}
  aside strong,aside span{max-width:85%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  aside strong{font:700 21px var(--display-font)}
  aside span{opacity:.8}
  .scroll{flex:1;min-width:0;overflow:auto;position:relative;mask-image:linear-gradient(transparent,black 15%,black 83%,transparent);padding:32vh 6% 42vh;scrollbar-width:none}
  .split .scroll{padding-left:2%}
  .scroll button,.plain{display:block;text-align:var(--align);width:100%;overflow-wrap:anywhere;font:750 var(--size)/1.3 var(--display-font);letter-spacing:-.025em;white-space:pre-wrap;padding:9px 0;transition:opacity .28s,transform .3s}
  .dim .scroll button:not(.active){opacity:.43}
  .scroll button.active{font-weight:800}
  .scroll button:hover{opacity:1!important}
  .syncing button{cursor:crosshair}
  .syncing .scroll button:hover{background:linear-gradient(90deg,#fff1,transparent 70%);border-radius:10px}
  .compact .scroll button,.compact .plain{font-size:min(25px,var(--size));padding:7px 0}
  .cinema,.sing{width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding:4% 8%;overflow:auto;text-align:center}
  .cinema button,.sing button{font:750 var(--size)/1.25 var(--display-font);letter-spacing:-.025em;text-wrap:balance;max-width:100%;overflow-wrap:anywhere}
  .cinema{display:grid;place-items:center}.cinema button {grid-area:1/1;font-size:clamp(24px,calc(var(--size)*1.45),82px);animation:focus .65s both}
  .sing button:not(.focus){opacity:.5;font-size:calc(var(--size)*.83)}
  .sing .focus{white-space:pre-wrap;font-size:min(6vw,calc(var(--size)*1.3))}
  .focus span{background:linear-gradient(90deg,#7dffe5 var(--fill),#ffffff91 var(--fill));background-clip:text;color:transparent;transition:color .1s}
  .count{font:800 90px var(--display-font);color:#7dffe5}
  small{position:absolute;bottom:9px;color:#fff9}
  @keyframes focus{from{opacity:0;filter:blur(12px);transform:translateY(14px)}}
  @media(prefers-reduced-motion:reduce){.cinema button{animation:none}}
  @container(max-width:760px){.split .scroll button{font-size:min(26px,var(--size))}aside strong{font-size:16px}}
</style>
