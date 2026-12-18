<script lang="ts">
  import { t } from "./i18n.svelte";
  import { likes } from "./likes.svelte";

  let { id, size = 18, always = true }: { id: number; size?: number; always?: boolean } = $props();
  const on = $derived(likes.has(id));
  let pop = $state(false);
</script>

<button
  class="heart"
  class:on
  class:hide={!always && !on}
  class:pop
  title={on ? t("likes.remove") : t("likes.add")}
  aria-pressed={on}
  onclick={(e) => {
    e.stopPropagation();
    likes.toggle(id);
    pop = true;
    setTimeout(() => (pop = false), 300);
  }}
>
  <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" stroke-width="2" stroke-linejoin="round">
    <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.3 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.6 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
  </svg>
</button>

<style>
  .heart {
    display: grid;
    place-items: center;
    color: var(--muted);
    padding: 4px;
    border-radius: 50%;
    transition: color 0.15s, transform 0.15s;
  }
  .heart:hover {
    color: var(--text);
    transform: scale(1.08);
  }
  .heart.on {
    color: var(--accent);
  }
  .heart.hide {
    opacity: 0;
  }
  :global(.row:hover) .heart.hide,
  :global(tr:hover) .heart.hide,
  .heart.hide:focus-visible {
    opacity: 1;
  }
  .heart.pop {
    animation: pop 0.3s ease-out;
  }
  @keyframes pop {
    40% {
      transform: scale(1.35);
    }
  }
</style>
