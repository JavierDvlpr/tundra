import { api, type UpdateInfo } from "./api";
import { UPDATE_REPO } from "./version";
import { DEMO } from "./demo";

const LAST = "tundra.updateCheck";

/** Busca versiones nuevas en GitHub una vez al día. */
class Updates {
  version = $state("");
  available = $state<UpdateInfo | null>(null);
  checking = $state(false);
  installing = $state(false);
  error = $state<string | null>(null);
  checked = $state(false);
  readonly enabled = !!UPDATE_REPO;

  async start() {
    try {
      this.version = await api.appVersion();
    } catch {
      /* demo */
    }
    if (DEMO || !this.enabled) return;
    const last = Number(localStorage.getItem(LAST) ?? 0);
    if (Date.now() - last > 24 * 3600 * 1000) this.check(true);
  }

  async check(quiet = false) {
    if (!this.enabled) return;
    this.checking = true;
    this.error = null;
    try {
      this.available = await api.checkUpdate(UPDATE_REPO);
      localStorage.setItem(LAST, String(Date.now()));
      this.checked = true;
    } catch (e) {
      if (!quiet) this.error = String(e);
    } finally {
      this.checking = false;
    }
  }

  async install() {
    const u = this.available;
    if (!u) return;
    if (!u.installer) return api.openLink(u.page);
    this.installing = true;
    this.error = null;
    try {
      await api.installUpdate(u.installer);
    } catch (e) {
      this.error = String(e);
      this.installing = false;
    }
  }
}

export const updates = new Updates();
