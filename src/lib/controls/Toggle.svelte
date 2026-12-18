<script lang="ts">
  let { checked, onchange, label }: { checked: boolean; onchange: (v: boolean) => void; label: string } = $props();
</script>

<button class="toggle" class:on={checked} role="switch" aria-checked={checked} aria-label={label} onclick={() => onchange(!checked)}>
  <span></span>
</button>

<style>
  .toggle {
    flex: none;
    width: 42px;
    height: 24px;
    border-radius: 12px;
    background: var(--active);
    position: relative;
    transition: background 0.15s;
  }
  .toggle span {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--text-2);
    transition: transform 0.15s, background 0.15s;
  }
  .toggle.on {
    background: var(--accent);
  }
  .toggle.on span {
    transform: translateX(18px);
    background: var(--bg);
  }
</style>
