<script lang="ts">
  import {
    checkVerdictLabel,
    checkVerdictTone,
    formatGiB,
    formatMiB,
    formatSpeed,
    formatUnixTime,
    metricsUrlFromEndpoint,
    type CheckResponse,
    type StatusResponse,
  } from "../lib/api";
  import type { UiViewMode } from "../lib/view-mode";

  let {
    status,
    check,
    viewMode,
    busyOp,
    onUnload,
    onRunCheck,
    onCopySnippet,
  }: {
    status: StatusResponse | null;
    check: CheckResponse | null;
    viewMode: UiViewMode;
    busyOp: string | null;
    onUnload: () => void;
    onRunCheck: () => void;
    onCopySnippet: (label: string, text: string) => void;
  } = $props();

  const gpuUsedPct = $derived.by<number | null>(() => {
    if (!check || check.gpu_total_mib == null || check.gpu_total_mib <= 0 || check.gpu_free_mib == null) {
      return null;
    }
    const used = Math.max(0, check.gpu_total_mib - check.gpu_free_mib);
    return Math.min(100, Math.round((used / check.gpu_total_mib) * 100));
  });
  const metricsUrl = $derived(status ? metricsUrlFromEndpoint(status.endpoint_url) : null);
</script>

<div class="overview">
  {#if status}
    <section class="panel">
      <div class="panel-hdr">
        <div>
          <h2>Registered Models</h2>
          <p class="sub">
            Models currently served over OpenAI-compatible HTTP with automatic idle eviction.
          </p>
        </div>
        <div class="actions">
          <button
            type="button"
            class="btn"
            disabled={busyOp !== null}
            onclick={onRunCheck}
          >
            {busyOp === "Preflight check" ? "Probing…" : "Run Preflight Check"}
          </button>
          <button
            type="button"
            class={["btn", status.loaded && "primary"]}
            disabled={busyOp !== null || !status.loaded}
            onclick={onUnload}
          >
            {busyOp === "Unload worker" ? "Unloading…" : "Unload to 0 MB VRAM"}
          </button>
        </div>
      </div>

      {#if status.models.length === 0}
        <p class="empty">
          No models registered yet. Add a <code>[[models]]</code> entry with
          <code>provider = "layerstream"</code> or use the Model Advisor tab to pick a quant.
        </p>
      {:else}
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Model ID</th>
                <th>Architecture</th>
                <th>Layers</th>
                <th>Context</th>
                <th>Size</th>
                <th>Speculation</th>
              </tr>
            </thead>
            <tbody>
              {#each status.models as model (model.id)}
                <tr>
                  <td>
                    <div class="model-id">{model.id}</div>
                    {#if viewMode === "advanced"}
                      <div class="mono-sub">{model.path}</div>
                    {/if}
                  </td>
                  <td class="nowrap"><code>{model.architecture}</code></td>
                  <td class="nowrap">{model.n_layers}</td>
                  <td class="nowrap">{model.context_length ?? "—"}</td>
                  <td class="nowrap">{formatGiB(model.file_gib)}</td>
                  <td class="nowrap">
                    {#if model.has_draft}
                      <span class="pill good">Draft model</span>
                    {:else if model.has_mtp}
                      <span class="pill good">MTP + N-gram</span>
                    {:else}
                      <span class="pill neutral">N-gram</span>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  {/if}

  {#if check}
    <section class="panel" aria-label="Preflight check report">
      <div class="panel-hdr">
        <div>
          <h2>Hardware &amp; Storage Preflight</h2>
          <p class="sub">
            Live GPU memory, NVMe O_DIRECT bandwidth, and per-model streaming verdicts.
          </p>
        </div>
        <span class="pill neutral">
          Cache I/O: {formatSpeed(check.cache_storage_mib_s)}
        </span>
      </div>

      {#if check.use_gpu && check.gpu_total_mib != null && check.gpu_free_mib != null}
        <div class="vram-meter">
          <div class="meter-labels">
            <span>GPU Memory</span>
            <span>
              {formatMiB(check.gpu_free_mib)} free of {formatMiB(check.gpu_total_mib)}
              {#if gpuUsedPct !== null}
                ({gpuUsedPct}% used)
              {/if}
            </span>
          </div>
          <div class="meter-track" role="progressbar" aria-valuenow={gpuUsedPct ?? 0} aria-valuemin={0} aria-valuemax={100}>
            <div class="meter-fill" style:--fill-pct={`${gpuUsedPct ?? 0}%`}></div>
          </div>
        </div>
      {:else if !check.use_gpu}
        <p class="sub">GPU acceleration is disabled for this session (CPU mode).</p>
      {:else}
        <p class="sub">
          GPU VRAM: Not probed on this backend (integrated/UMA or driver sysfs unavailable).
        </p>
      {/if}

      {#if check.models.length > 0}
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Size</th>
                <th>Storage</th>
                <th>O_DIRECT</th>
                <th>Est. Floor</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {#each check.models as m (m.id)}
                <tr>
                  <td>
                    <div class="model-id">{m.id}</div>
                    {#if m.warning}
                      <div class="warn-text">{m.warning}</div>
                    {/if}
                  </td>
                  <td class="nowrap">{formatGiB(m.size_gib)}</td>
                  <td class="nowrap">{formatSpeed(m.storage_mib_s)}</td>
                  <td class="nowrap">
                    <span class={["pill", m.direct_io ? "good" : "warn"]}>
                      {m.direct_io ? "Active" : "Buffered"}
                    </span>
                  </td>
                  <td class="nowrap">
                    {m.fits_in_vram ? "Full VRAM" : m.est_base_tps > 0 ? `${m.est_base_tps.toFixed(2)} tok/s` : "—"}
                  </td>
                  <td class="nowrap">
                    <span class={["pill", checkVerdictTone(m.verdict)]}>
                      {checkVerdictLabel(m.verdict)}
                    </span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  {/if}

  {#if status && viewMode === "advanced"}
    <section class="panel" aria-label="Runtime diagnostics">
      <h2>Runtime Diagnostics</h2>
      <dl class="kv-grid">
        <div>
          <dt>OpenAI Endpoint</dt>
          <dd class="copy-row">
            <code>{status.endpoint_url}</code>
            <button
              type="button"
              class="copy-btn"
              onclick={() => onCopySnippet("OpenAI endpoint URL", status.endpoint_url)}
            >
              Copy
            </button>
          </dd>
        </div>
        <div>
          <dt>Prometheus Metrics</dt>
          <dd class="copy-row">
            <code>{metricsUrl}</code>
            {#if metricsUrl}
              <button
                type="button"
                class="copy-btn"
                onclick={() => onCopySnippet("Prometheus /metrics URL", metricsUrl)}
              >
                Copy
              </button>
            {/if}
          </dd>
        </div>
        <div>
          <dt>Cache Directory</dt>
          <dd><code>{status.cache_dir}</code></dd>
        </div>
        <div>
          <dt>I/O Configuration</dt>
          <dd>
            O_DIRECT {status.prefer_direct_io ? "preferred" : "off"} · threads {status.io_threads ?? status.hardware_profile.recommended_io_threads}
          </dd>
        </div>
        <div>
          <dt>Host Capabilities</dt>
          <dd>
            model_assets={status.negotiated_capabilities.model_assets ? "yes" : "no"} ·
            plugin_status={status.negotiated_capabilities.plugin_status ? "yes" : "no"}
          </dd>
        </div>
        <div>
          <dt>Last Telemetry Update</dt>
          <dd>{formatUnixTime(status.telemetry.last_updated_unix_secs)}</dd>
        </div>
      </dl>
    </section>
  {/if}
</div>

<style>
  .overview {
    display: grid;
    gap: 14px;
  }
  .panel {
    background: var(--ls-panel);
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
  .panel-hdr > div {
    flex: 1 1 300px;
    min-width: 0;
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
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .btn {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    cursor: pointer;
    font: inherit;
    font-size: 0.85rem;
    font-weight: 600;
    padding: 6px 12px;
  }
  .btn.primary {
    background: var(--ls-accent);
    border-color: var(--ls-accent);
    color: var(--ls-accent-ink);
  }
  .btn:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  .btn:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
  .btn.primary:disabled {
    background: var(--ls-panel-strong);
    border-color: var(--ls-border);
    color: var(--ls-muted);
    opacity: 0.65;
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
  .pill.bad {
    border-color: var(--ls-bad);
    color: var(--ls-bad);
  }
  .pill.neutral {
    border-color: var(--ls-border);
    color: var(--ls-muted);
  }
  .table-wrap {
    overflow-x: auto;
  }
  table {
    border-collapse: collapse;
    font-size: 0.85rem;
    min-width: 560px;
    width: 100%;
  }
  .nowrap {
    white-space: nowrap;
  }
  .copy-row {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .copy-btn {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-muted);
    cursor: pointer;
    font: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 2px 6px;
  }
  .copy-btn:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  th,
  td {
    border-bottom: 1px solid var(--ls-border-soft);
    padding: 8px 10px;
    text-align: left;
    vertical-align: top;
  }
  th {
    color: var(--ls-muted);
    font-size: 0.78rem;
    font-weight: 600;
  }
  .model-id {
    font-weight: 600;
  }
  .mono-sub {
    color: var(--ls-muted);
    font-family: monospace;
    font-size: 0.78rem;
    word-break: break-all;
  }
  .warn-text {
    color: var(--ls-warn);
    font-size: 0.78rem;
    margin-top: 2px;
  }
  .empty {
    color: var(--ls-muted);
    font-size: 0.85rem;
    margin: 0;
  }
  .vram-meter {
    display: grid;
    gap: 6px;
  }
  .meter-labels {
    display: flex;
    font-size: 0.85rem;
    justify-content: space-between;
  }
  .meter-track {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border-soft);
    border-radius: 999px;
    height: 8px;
    overflow: hidden;
  }
  .meter-fill {
    background: var(--ls-accent);
    height: 100%;
    width: var(--fill-pct, 0%);
  }
  .kv-grid {
    display: grid;
    gap: 10px 14px;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    margin: 0;
  }
  dt {
    color: var(--ls-muted);
    font-size: 0.78rem;
    font-weight: 600;
  }
  dd {
    font-size: 0.85rem;
    margin: 2px 0 0;
    word-break: break-all;
  }
</style>
