import { i18n } from "./i18n.svelte";

export const local = (es: string, en: string) => i18n.lang === "es" ? es : en;
