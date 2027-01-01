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
    type MetricsResponse,
    type SmokeHistoryEntry,
    type SmokeTestResponse,
    type StatusResponse,
  } from "../lib/api";
  import type { UiViewMode } from "../lib/view-mode";
  import SetupChecklist from "./SetupChecklist.svelte";

  let {
    status,
    check,
    smokeTest,
    smokeHistory,
    metrics,
    viewMode,
    busyOp,
    onUnload,
    onRunCheck,
    onRunSmokeTest,
    onClearSmokeHistory,
    onRefreshMetrics,
    onOpenAdvisor,
    onRunTuneSave,
    onOpenTuning,
    onCopySnippet,
  }: {
    status: StatusResponse | null;
    check: CheckResponse | null;
    smokeTest: SmokeTestResponse | null;
    smokeHistory: readonly SmokeHistoryEntry[];
    metrics: MetricsResponse | null;
    viewMode: UiViewMode;
    busyOp: string | null;
    onUnload: () => void;
    onRunCheck: () => void;
    onRunSmokeTest: (args: {
      model?: string;
      prompt: string;
      max_tokens: number;
      temperature: number;
      enable_thinking?: boolean;
    }) => void;
    onClearSmokeHistory: () => void;
    onRefreshMetrics: () => void;
    onOpenAdvisor: () => void;
    onRunTuneSave: () => void;
    onOpenTuning: () => void;
    onCopySnippet: (label: string, text: string) => void;
  } = $props();

  let selectedModel = $state("");
  let smokePrompt = $state("Say hello in one short sentence.");
  let smokeMaxTokens = $state<number | null>(32);
  let smokeTemperature = $state<number | null>(0);
  let disableThinking = $state(false);

  const effectiveModel = $derived.by<string>(() => {
    const models = status?.models ?? [];
    if (selectedModel && models.some((m) => m.id === selectedModel)) {
      return selectedModel;
    }
    return models[0]?.id ?? "";
  });

  function submitSmokeTest(event: SubmitEvent): void {
    event.preventDefault();
    const prompt = smokePrompt.trim();
    if (!prompt || !effectiveModel) return;
    const maxTokens =
      typeof smokeMaxTokens === "number" && Number.isFinite(smokeMaxTokens)
        ? Math.min(256, Math.max(1, Math.trunc(smokeMaxTokens)))
        : 32;
    const temperature =
      typeof smokeTemperature === "number" && Number.isFinite(smokeTemperature)
        ? Math.min(2, Math.max(0, smokeTemperature))
        : 0;
    onRunSmokeTest({
      model: effectiveModel,
      prompt,
      max_tokens: maxTokens,
      temperature,
      enable_thinking: disableThinking ? false : undefined,
    });
  }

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
    <SetupChecklist
      {status}
      {check}
      {busyOp}
      {onOpenAdvisor}
      {onRunTuneSave}
      {onOpenTuning}
      {onCopySnippet}
    />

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

    {#if status.models.length > 0}
      <section class="panel" aria-label="Quick inference smoke test">
        <div class="panel-hdr">
          <div>
            <h2>Quick Inference Smoke Test</h2>
            <p class="sub">
              Send a short prompt to a registered model to verify streaming inference and populate live telemetry.
            </p>
          </div>
          {#if smokeTest}
            <span class="pill good">{smokeTest.decode_tok_s.toFixed(1)} tok/s</span>
          {/if}
        </div>

        <form class="smoke-form" onsubmit={submitSmokeTest}>
          <div class="smoke-row">
            <label class="field model-field">
              <span>Model</span>
              <select
                value={effectiveModel}
                onchange={(e) => (selectedModel = e.currentTarget.value)}
              >
                {#each status.models as m (m.id)}
                  <option value={m.id}>{m.id}</option>
                {/each}
              </select>
            </label>
            <label class="field num-field">
              <span>Max Tokens</span>
              <input type="number" min="1" max="256" step="1" bind:value={smokeMaxTokens} />
            </label>
            <label class="field num-field">
              <span>Temp</span>
              <input type="number" min="0" max="2" step="0.1" bind:value={smokeTemperature} />
            </label>
            <label class="check">
              <input type="checkbox" bind:checked={disableThinking} />
              <span>Disable thinking</span>
            </label>
          </div>
          <div class="smoke-prompt-row">
            <input
              type="text"
              aria-label="Smoke test prompt"
              placeholder="Say hello in one short sentence."
              bind:value={smokePrompt}
              required
            />
            <button
              type="submit"
              class="btn primary"
              disabled={busyOp !== null || !smokePrompt.trim() || !effectiveModel}
            >
              {busyOp === "Smoke test" ? "Generating…" : "Run Smoke Test"}
            </button>
          </div>
        </form>

        {#if smokeTest}
          <div class="smoke-result">
            <div class="smoke-meta">
              <span class="pill neutral">{smokeTest.model}</span>
              <span class="pill neutral">
                {smokeTest.prompt_tokens} in / {smokeTest.completion_tokens} out tok
              </span>
              <span class="pill neutral">{smokeTest.elapsed_secs.toFixed(2)}s</span>
              {#if smokeTest.io_mib_s > 0}
                <span class="pill neutral">{formatSpeed(smokeTest.io_mib_s)}</span>
              {/if}
              {#if smokeTest.total_layers > 0}
                <span class="pill neutral">
                  {smokeTest.resident_layers}/{smokeTest.total_layers} layers pinned
                </span>
              {/if}
              {#if smokeTest.finish_reason}
                <span class="pill neutral">finish: {smokeTest.finish_reason}</span>
              {/if}
            </div>
            <pre class="smoke-reply">{smokeTest.reply || "(empty response)"}</pre>
          </div>
        {/if}

        {#if smokeHistory.length > 0}
          <div class="history-block">
            <div class="history-hdr">
              <span class="label">Session Smoke-Test History ({smokeHistory.length})</span>
              <button type="button" class="copy-btn" onclick={onClearSmokeHistory}>
                Clear History
              </button>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Prompt</th>
                    <th>Tokens</th>
                    <th>Decode</th>
                    <th>I/O</th>
                    <th>Pinned</th>
                    <th>Elapsed</th>
                  </tr>
                </thead>
                <tbody>
                  {#each smokeHistory as entry (entry.id)}
                    <tr>
                      <td class="nowrap"><code>{entry.result.model}</code></td>
                      <td class="history-prompt">{entry.prompt}</td>
                      <td class="nowrap">
                        {entry.result.prompt_tokens}/{entry.result.completion_tokens}
                      </td>
                      <td class="nowrap">
                        <strong>{entry.result.decode_tok_s.toFixed(1)} tok/s</strong>
                      </td>
                      <td class="nowrap">{formatSpeed(entry.result.io_mib_s)}</td>
                      <td class="nowrap">
                        {entry.result.total_layers > 0
                          ? `${entry.result.resident_layers}/${entry.result.total_layers}`
                          : "—"}
                      </td>
                      <td class="nowrap">{entry.result.elapsed_secs.toFixed(2)}s</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </div>
        {/if}
      </section>
    {/if}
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

      <div class="metrics-viewer" aria-label="Live Prometheus metrics">
        <div class="metrics-hdr">
          <span class="label">Live Prometheus Metrics Snapshot</span>
          <div class="actions">
            <button
              type="button"
              class="copy-btn"
              disabled={busyOp !== null}
              onclick={onRefreshMetrics}
            >
              {busyOp === "Load metrics"
                ? "Loading…"
                : metrics
                  ? "Refresh Metrics"
                  : "Load Live Metrics"}
            </button>
            {#if metrics}
              <button
                type="button"
                class="copy-btn"
                onclick={() => onCopySnippet("Prometheus metrics text", metrics.text)}
              >
                Copy Metrics
              </button>
            {/if}
          </div>
        </div>
        {#if metrics}
          <pre class="metrics-raw">{metrics.text}</pre>
        {/if}
      </div>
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
  .smoke-form {
    display: grid;
    gap: 10px;
  }
  .smoke-row {
    align-items: end;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .smoke-prompt-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .smoke-prompt-row input {
    flex: 1 1 280px;
  }
  .field {
    display: grid;
    font-size: 0.85rem;
    gap: 4px;
  }
  .model-field {
    flex: 2 1 220px;
  }
  .num-field {
    flex: 0 1 110px;
  }
  .check {
    align-items: center;
    display: flex;
    font-size: 0.85rem;
    gap: 6px;
    padding: 6px 0;
  }
  input[type="text"],
  input[type="number"],
  select {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    font: inherit;
    font-size: 0.85rem;
    min-width: 0;
    padding: 6px 10px;
  }
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  .smoke-result {
    display: grid;
    gap: 8px;
  }
  .smoke-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .smoke-reply {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border-soft);
    border-radius: var(--ls-radius);
    font-family: inherit;
    font-size: 0.85rem;
    margin: 0;
    padding: 10px 12px;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .history-block,
  .metrics-viewer {
    border-top: 1px solid var(--ls-border-soft);
    display: grid;
    gap: 8px;
    padding-top: 10px;
  }
  .history-hdr,
  .metrics-hdr {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: space-between;
  }
  .label {
    color: var(--ls-muted);
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }
  .history-prompt {
    max-width: 240px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .metrics-raw {
    background: var(--ls-bg);
    border: 1px solid var(--ls-border-soft);
    border-radius: var(--ls-radius);
    font-size: 0.78rem;
    margin: 0;
    max-height: 260px;
    overflow: auto;
    padding: 10px 12px;
    white-space: pre;
  }
</style>
