<script lang="ts">
  import {onMount} from "svelte";
  import {getCurrentWebviewWindow} from "@tauri-apps/api/webviewWindow";
  import {DEMO} from "../demo";
  let frame=$state({title:"Tundra",text:"♪",next:"",font:30,align:"center",plain:false});
  const close=()=>DEMO?window.close():getCurrentWebviewWindow().close();
  onMount(()=>{
    if(DEMO){
      const channel=new BroadcastChannel("tundra-lyrics");
      channel.onmessage=e=>frame=e.data;
      return ()=>channel.close();
    }
    const off=getCurrentWebviewWindow().listen<typeof frame>("lyrics-frame",e=>frame=e.payload);
    return ()=>{off.then(f=>f())};
  });
</script>
<svelte:window onkeydown={e=>{if(e.key==="Escape")close()}}/>
<div class="glassline" style:text-align={frame.align} data-tauri-drag-region>
  <header data-tauri-drag-region><span data-tauri-drag-region>{frame.title}</span><button aria-label="Cerrar / Close" onclick={close}>×</button></header>
  <div class="words" class:plain={frame.plain}>
    <strong style:font-size={Math.min(40,frame.font)+"px"} data-tauri-drag-region>{frame.text}</strong>
    <p data-tauri-drag-region>{frame.next}</p>
  </div>
</div>
<style>
  .glassline{height:100vh;display:flex;flex-direction:column;padding:5px 18px 12px;background:linear-gradient(120deg,#081321c7,#0c1729a6);color:white;border:1px solid #ffffff38;border-radius:19px;text-shadow:0 2px 6px #000;overflow:hidden}
  header {display:flex;align-items:center;color:#fffd;font-size:12px;cursor:move}
  span {flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  button {font-size:22px;padding:0 6px}
  .words{overflow:auto;margin:auto 0;overflow-wrap:anywhere;line-height:1.17}
  .plain{white-space:pre-wrap}
  p {font-size:16px;color:#fffb;margin:5px 0 0}
</style>
