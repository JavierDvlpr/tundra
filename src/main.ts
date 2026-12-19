import { mount } from "svelte";
import "./app.css";
async function boot() {
  const target = document.getElementById("app")!;
  if (new URLSearchParams(location.search).get("overlay") === "lyrics") {
    document.body.style.background="transparent";
    const {default: Overlay}=await import("./lib/lyrics/Floating.svelte");
    mount(Overlay,{target});
  } else {
    await import("./lib/themes.svelte");
    const {default: App}=await import("./App.svelte");
    mount(App,{target});
  }
}
void boot();
