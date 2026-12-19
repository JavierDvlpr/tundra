<script lang="ts">
  import {onMount} from "svelte";
  import {player} from "../player.svelte";
  import {DEMO} from "../demo";
  let {hue,particles=false}:{hue:number;particles?:boolean}=$props();
  let canvas:HTMLCanvasElement;
  onMount(()=>{
    let frame=0;
    const bins=new Uint8Array(1024);
    const amp=new Float32Array(84);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let last=0;
    function draw(now:number){
      frame=requestAnimationFrame(draw);
      if(now-last<(reduced.matches?100:30))return;
      last=now;
      const g=canvas.getContext("2d");
      if(!g)return;
      const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2);
      if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
        canvas.width=w*d;canvas.height=h*d;
      }
      g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
      const analyzer=player.analyser;
      if(analyzer)analyzer.getByteFrequencyData(bins);
      for(let i=0;i<amp.length;i++){
        const v=player.playing?(analyzer?bins[Math.floor(2*Math.pow(320,i/84))]/255:DEMO?.45+.24*Math.sin(i*.43+now*.003):0):0;
        amp[i]+=(v-amp[i])*(v>amp[i]?.55:.14);
        const height=4+amp[i]*h*.25;
        g.fillStyle="hsla("+(hue+i*.7)+",88%,76%,.48)";
        g.beginPath();g.roundRect(i*w/84,h-height,w/125,height+4,4);g.fill();
        if(particles){
          const phase=player.playing&&!reduced.matches?now/24000:0;
          const x=w*((i*.61803)%1)+amp[i]*15;
          const y=h*(1-((i*.392+phase*(1+i%4))%1));
          g.beginPath();g.arc(x,y,1+amp[i]*3,0,Math.PI*2);g.fill();
        }
      }
    }
    frame=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(frame);
  });
</script>
<canvas bind:this={canvas} aria-hidden="true"></canvas>
<style>canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}</style>
