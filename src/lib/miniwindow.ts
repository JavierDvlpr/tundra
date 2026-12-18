import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { DEMO } from "./demo";
import { ui } from "./ui.svelte";

const MINI = new LogicalSize(400, 112);
let saved: { w: number; h: number; maximized: boolean } | null = null;

/** Convierte la ventana en un reproductor chiquito, siempre visible encima de todo. */
export async function enterMini() {
  ui.lyrics = false;
  ui.mini = true;
  if (DEMO) return;
  const w = getCurrentWindow();
  const scale = await w.scaleFactor();
  const size = (await w.innerSize()).toLogical(scale);
  saved = { w: size.width, h: size.height, maximized: await w.isMaximized() };
  if (saved.maximized) await w.unmaximize();
  await w.setDecorations(false);
  await w.setMinSize(null);
  await w.setSize(MINI);
  await w.setResizable(false);
  await w.setAlwaysOnTop(true);
}

export async function exitMini() {
  ui.mini = false;
  if (DEMO) return;
  const w = getCurrentWindow();
  await w.setAlwaysOnTop(false);
  await w.setResizable(true);
  await w.setDecorations(true);
  await w.setMinSize(new LogicalSize(960, 600));
  await w.setSize(new LogicalSize(Math.max(960, saved?.w ?? 1280), Math.max(600, saved?.h ?? 800)));
  if (saved?.maximized) await w.maximize();
}
