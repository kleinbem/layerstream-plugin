<script lang="ts">
  import {
    buildCachedModelTomlSnippet,
    formatGiB,
    formatUnixTime,
    joinCachePath,
    type CacheListResponse,
  } from "../lib/api";

  let {
    cache,
    busyOp,
    activatingPath,
    onRefreshCache,
    onActivateCache,
    onInspectCache,
    onDeleteCache,
    onCopySnippet,
  }: {
    cache: CacheListResponse | null;
    busyOp: string | null;
    activatingPath: string | null;
    onRefreshCache: () => void;
    onActivateCache: (relativePath: string) => void;
    onInspectCache: (fullPath: string) => void;
    onDeleteCache: (relativePath: string) => void;
    onCopySnippet: (label: string, text: string) => void;
  } = $props();

  let confirmTarget = $state<string | null>(null);

  const reclaimableGiB = $derived.by(() => {
    if (!cache) return 0;
    return cache.entries
      .filter((e) => !e.active)
      .reduce((acc, e) => acc + e.size_gib, 0);
  });

  function requestDelete(relPath: string): void {
    confirmTarget = relPath;
  }

  function confirmDelete(relPath: string): void {
    confirmTarget = null;
    onDeleteCache(relPath);
  }
</script>

<section class="panel" aria-label="Cached GGUF artifacts">
  <div class="panel-hdr">
    <div>
      <h2>NVMe Model Cache</h2>
      <p class="sub">
        Cached Hugging Face GGUF artifacts in <code>{cache?.cache_dir ?? "…"}</code>. Activate any
        cached file immediately (0 MB idle VRAM), inspect its GGUF header, or reclaim NVMe space.
      </p>
    </div>
    <div class="hdr-right">
      {#if cache}
        <span class="pill neutral">
          {cache.entry_count} file{cache.entry_count === 1 ? "" : "s"} · {formatGiB(cache.total_gib)}
        </span>
        {#if reclaimableGiB > 0.01}
          <span class="pill warn">{formatGiB(reclaimableGiB)} reclaimable</span>
        {/if}
      {/if}
      <button type="button" class="btn" disabled={busyOp !== null} onclick={onRefreshCache}>
        Refresh Cache
      </button>
    </div>
  </div>

  {#if !cache}
    <p class="empty">Loading cache inventory…</p>
  {:else if cache.entries.length === 0}
    <p class="empty">No cached <code>.gguf</code> files found in this directory.</p>
  {:else}
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Artifact</th>
            <th>Size</th>
            <th>Modified</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {#each cache.entries as entry (entry.relative_path)}
            <tr>
              <td>
                <div class="filename">{entry.filename}</div>
                <div class="mono-sub">{entry.relative_path}</div>
              </td>
              <td class="nowrap">{formatGiB(entry.size_gib)}</td>
              <td class="nowrap">{formatUnixTime(entry.modified_unix_secs)}</td>
              <td class="nowrap">
                {#if entry.active}
                  <span class="pill good">Active</span>
                {:else}
                  <span class="pill neutral">Cached</span>
                {/if}
              </td>
              <td class="nowrap">
                {#if confirmTarget === entry.relative_path}
                  <div class="action-row">
                    <button
                      type="button"
                      class="btn danger"
                      disabled={busyOp !== null}
                      onclick={() => confirmDelete(entry.relative_path)}
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      class="btn"
                      disabled={busyOp !== null}
                      onclick={() => (confirmTarget = null)}
                    >
                      Cancel
                    </button>
                  </div>
                {:else}
                  <div class="action-row">
                    {#if !entry.active}
                      <button
                        type="button"
                        class="btn primary"
                        disabled={busyOp !== null}
                        onclick={() => onActivateCache(entry.relative_path)}
                      >
                        {activatingPath === entry.relative_path ? "Activating…" : "Activate"}
                      </button>
                    {/if}
                    <button
                      type="button"
                      class="btn"
                      disabled={busyOp !== null}
                      onclick={() =>
                        onInspectCache(joinCachePath(cache.cache_dir, entry.relative_path))}
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      class="btn"
                      onclick={() =>
                        onCopySnippet(
                          "GGUF path",
                          joinCachePath(cache.cache_dir, entry.relative_path),
                        )}
                    >
                      Copy Path
                    </button>
                    <button
                      type="button"
                      class="btn"
                      onclick={() =>
                        onCopySnippet(
                          "Plugin config snippet",
                          buildCachedModelTomlSnippet(cache.cache_dir, entry.relative_path),
                        )}
                    >
                      Copy TOML
                    </button>
                    {#if !entry.active}
                      <button
                        type="button"
                        class="btn danger"
                        disabled={busyOp !== null}
                        onclick={() => requestDelete(entry.relative_path)}
                      >
                        Delete
                      </button>
                    {/if}
                  </div>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>

<style>
  .panel {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius-lg);
    display: grid;
    gap: 12px;
    padding: 14px 16px;
  }
  .panel-hdr {
    align-items: flex-start;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: space-between;
  }
  .panel-hdr > div:first-child {
    flex: 1 1 320px;
    min-width: 0;
  }
  .hdr-right {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  h2 {
    font-size: 1rem;
    font-weight: 600;
    margin: 0 0 2px;
  }
  .sub {
    color: var(--ls-muted);
    font-size: 0.85rem;
    margin: 0;
  }
  .table-wrap {
    overflow-x: auto;
  }
  table {
    border-collapse: collapse;
    font-size: 0.85rem;
    min-width: 680px;
    width: 100%;
  }
  .nowrap {
    white-space: nowrap;
  }
  th,
  td {
    border-bottom: 1px solid var(--ls-border-soft);
    padding: 10px;
    text-align: left;
    vertical-align: top;
  }
  th {
    color: var(--ls-muted);
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }
  .filename {
    font-weight: 600;
  }
  .mono-sub {
    color: var(--ls-muted);
    font-family: monospace;
    font-size: 0.78rem;
    word-break: break-all;
  }
  .action-row {
    display: flex;
    flex-wrap: nowrap;
    gap: 6px;
  }
  .btn {
    background: var(--ls-panel);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    cursor: pointer;
    font: inherit;
    font-size: 0.78rem;
    padding: 4px 8px;
  }
  .btn.primary {
    background: var(--ls-accent);
    border-color: var(--ls-accent);
    color: var(--ls-accent-ink);
  }
  .btn.danger {
    border-color: var(--ls-bad);
    color: var(--ls-bad);
  }
  .btn:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  .btn:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
  .pill {
    border: 1px solid var(--ls-border);
    border-radius: 999px;
    display: inline-flex;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 2px 8px;
    white-space: nowrap;
  }
  .pill.good {
    border-color: var(--ls-good);
    color: var(--ls-good);
  }
  .pill.warn {
    border-color: var(--ls-warn);
    color: var(--ls-warn);
  }
  .pill.neutral {
    border-color: var(--ls-border);
    color: var(--ls-muted);
  }
  .empty {
    color: var(--ls-muted);
    font-size: 0.85rem;
    margin: 0;
  }
</style>
