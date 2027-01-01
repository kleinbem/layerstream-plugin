<script lang="ts">
  import type { HfSearchItem } from "../lib/api";

  let {
    busyOp,
    results,
    onSearch,
    onPickRepo,
  }: {
    busyOp: string | null;
    results: readonly HfSearchItem[];
    onSearch: (query: string) => void;
    onPickRepo: (repoId: string) => void;
  } = $props();

  let open = $state(false);
  let query = $state("Qwen3 GGUF");

  function formatCount(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
    return String(n);
  }

  function handleSearch(): void {
    if (busyOp !== null) return;
    const trimmed = query.trim();
    if (!trimmed) return;
    onSearch(trimmed);
  }
</script>

<div class="hf-box">
  <button
    type="button"
    class="btn sm"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    {open ? "Hide Hugging Face Search" : "Browse Hugging Face GGUF Repos…"}
  </button>

  {#if open}
    <div class="hf-panel" aria-label="Hugging Face Hub GGUF search">
      <div class="hf-row">
        <input
          type="text"
          aria-label="Search Hugging Face GGUF repositories"
          bind:value={query}
          placeholder="Search public GGUF repos (e.g. Qwen3, Llama-3.3, DeepSeek)…"
          onkeydown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSearch();
            }
          }}
        />
        <button
          type="button"
          class="btn primary sm"
          disabled={busyOp !== null || query.trim().length === 0}
          onclick={handleSearch}
        >
          {busyOp === "Search Hugging Face" ? "Searching…" : "Search Hub"}
        </button>
      </div>

      {#if results.length > 0}
        <ul class="hf-list">
          {#each results as item (item.id)}
            <li class="hf-item">
              <div class="hf-meta">
                <code>{item.id}</code>
                <span class="muted">
                  {formatCount(item.downloads)} dl · {formatCount(item.likes)} likes
                </span>
                {#if item.gated}
                  <span class="pill warn">Gated</span>
                {/if}
              </div>
              <button
                type="button"
                class="btn sm"
                disabled={busyOp !== null}
                onclick={() => {
                  onPickRepo(item.id);
                  open = false;
                }}
              >
                Analyze Quants
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>

<style>
  .hf-box {
    display: grid;
    gap: 8px;
  }
  .hf-panel {
    background: var(--ls-panel);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    display: grid;
    gap: 8px;
    padding: 10px;
  }
  .hf-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  input {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    flex: 1 1 220px;
    font: inherit;
    font-size: 0.85rem;
    min-width: 0;
    padding: 5px 9px;
  }
  input:focus-visible,
  .btn:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  .hf-list {
    display: grid;
    gap: 6px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .hf-item {
    align-items: center;
    border-top: 1px solid var(--ls-border-soft);
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: space-between;
    padding-top: 6px;
  }
  .hf-meta {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 0.85rem;
  }
  .muted {
    color: var(--ls-muted);
    font-size: 0.78rem;
  }
  .btn {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    cursor: pointer;
    font: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    justify-self: start;
    padding: 4px 10px;
  }
  .btn.primary {
    background: var(--ls-accent);
    border-color: var(--ls-accent);
    color: var(--ls-accent-ink);
  }
  .btn:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
  .pill.warn {
    border: 1px solid var(--ls-warn);
    border-radius: 999px;
    color: var(--ls-warn);
    font-size: 0.78rem;
    padding: 1px 7px;
  }
</style>
