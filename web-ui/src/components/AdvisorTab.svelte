<script lang="ts">
  import {
    buildMeshModelSnippet,
    formatBytes,
    formatSpeed,
    quantVerdictTone,
    type HfSearchItem,
    type InspectResponse,
    type QuantRecommendation,
    type RecommendResponse,
  } from "../lib/api";
  import HfGgufSearch from "./HfGgufSearch.svelte";

  let {
    recommendation,
    inspection,
    hfSearchResults,
    pullingUri,
    busyOp,
    onSearchHf,
    onRecommend,
    onInspect,
    onPull,
    onCopySnippet,
  }: {
    recommendation: RecommendResponse | null;
    inspection: InspectResponse | null;
    hfSearchResults: readonly HfSearchItem[];
    pullingUri: string | null;
    busyOp: string | null;
    onSearchHf: (query: string) => void;
    onRecommend: (args: {
      repo: string;
      revision?: string;
      free_ram_gb?: number;
      nvme_mib_s?: number;
      no_draft: boolean;
    }) => void;
    onInspect: (spec: string) => void;
    onPull: (spec: string, quant: string) => void;
    onCopySnippet: (label: string, text: string) => void;
  } = $props();

  let repoInput = $state("");
  let revisionInput = $state("");
  let freeVramInput = $state<number | null>(null);
  let nvmeSpeedInput = $state<number | null>(null);
  let noDraft = $state(false);
  let inspectInput = $state("");

  const QUICK_REPOS = [
    "Qwen/Qwen2.5-14B-Instruct-GGUF",
    "unsloth/Qwen3-30B-A3B-GGUF",
    "bartowski/Llama-3.3-70B-Instruct-GGUF",
  ] as const;

  function pickQuickRepo(repo: string): void {
    repoInput = repo;
    revisionInput = "";
  }

  function pickAndRecommendRepo(repo: string): void {
    repoInput = repo;
    revisionInput = "";
    const freeRam =
      typeof freeVramInput === "number" && Number.isFinite(freeVramInput)
        ? freeVramInput
        : undefined;
    const nvme =
      typeof nvmeSpeedInput === "number" && Number.isFinite(nvmeSpeedInput)
        ? nvmeSpeedInput
        : undefined;
    onRecommend({
      repo,
      free_ram_gb: freeRam,
      nvme_mib_s: nvme,
      no_draft: noDraft,
    });
  }

  function submitRecommend(event: SubmitEvent): void {
    event.preventDefault();
    const repo = repoInput.trim();
    if (!repo) return;
    const freeRam =
      typeof freeVramInput === "number" && Number.isFinite(freeVramInput)
        ? freeVramInput
        : undefined;
    const nvme =
      typeof nvmeSpeedInput === "number" && Number.isFinite(nvmeSpeedInput)
        ? nvmeSpeedInput
        : undefined;
    onRecommend({
      repo,
      revision: revisionInput.trim() || undefined,
      free_ram_gb: freeRam,
      nvme_mib_s: nvme,
      no_draft: noDraft,
    });
  }

  function submitInspect(event: SubmitEvent): void {
    event.preventDefault();
    const spec = inspectInput.trim();
    if (!spec) return;
    onInspect(spec);
  }

  function inspectCandidate(rec: QuantRecommendation): void {
    inspectInput = rec.hf_uri;
    onInspect(rec.hf_uri);
  }
</script>

<div class="advisor">
  <section class="panel">
    <h2>Hugging Face Quant Advisor</h2>
    <p class="sub">
      Rank every GGUF quantization in a repository against your host GPU VRAM and NVMe speed before
      downloading a single gigabyte.
    </p>

    <HfGgufSearch
      {busyOp}
      results={hfSearchResults}
      onSearch={onSearchHf}
      onPickRepo={pickAndRecommendRepo}
    />

    <form class="form" onsubmit={submitRecommend}>
      <div class="row-grow">
        <label class="field grow">
          <span>Hugging Face Repository</span>
          <input
            type="text"
            placeholder="Qwen/Qwen2.5-14B-Instruct-GGUF"
            bind:value={repoInput}
            required
          />
        </label>
        <label class="field small">
          <span>Revision</span>
          <input type="text" placeholder="main" bind:value={revisionInput} />
        </label>
      </div>

      <div class="quick-picks" aria-label="Example repositories">
        <span class="quick-label">Examples:</span>
        {#each QUICK_REPOS as repo (repo)}
          <button type="button" class="chip" onclick={() => pickQuickRepo(repo)}>
            {repo}
          </button>
        {/each}
      </div>

      <div class="row-grow">
        <label class="field small">
          <span>Free VRAM Override (GiB)</span>
          <input
            type="number"
            min="0.5"
            step="any"
            placeholder="auto probe"
            bind:value={freeVramInput}
          />
        </label>
        <label class="field small">
          <span>NVMe Override (MiB/s)</span>
          <input
            type="number"
            min="10"
            step="any"
            placeholder="auto probe"
            bind:value={nvmeSpeedInput}
          />
        </label>
      </div>

      <div class="actions">
        <label class="check">
          <input type="checkbox" bind:checked={noDraft} />
          <span>Conservative 1-tok/sweep (no draft model)</span>
        </label>
        <button type="submit" class="btn primary" disabled={busyOp !== null || !repoInput.trim()}>
          {busyOp === "Quant advisor" ? "Analyzing repo…" : "Recommend Quants"}
        </button>
      </div>
    </form>

    {#if recommendation}
      <div class="summary-bar">
        <span><strong>{recommendation.repo_id}@{recommendation.revision}</strong></span>
        <span>
          VRAM: {recommendation.free_vram_gib.toFixed(1)} GiB{recommendation.vram_fallback
            ? " (default — override above)"
            : ""}
        </span>
        <span>Storage: {formatSpeed(recommendation.storage_mib_s)}</span>
        <span>Draft: {recommendation.draft_enabled ? "enabled" : "off"}</span>
      </div>

      {#if recommendation.header_peek}
        <div class="peek">
          <strong>256 KiB Remote Header Peek:</strong> <code>{recommendation.header_peek}</code>
        </div>
      {/if}

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Quant</th>
              <th>Size</th>
              <th>VRAM Resident vs Streamed</th>
              <th>Est. Speed</th>
              <th>Verdict</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {#each recommendation.candidates as rec (rec.hf_uri)}
              <tr class={{ recommended: rec.recommended }}>
                <td>
                  <div class="quant-cell">
                    <strong>{rec.candidate.quant}</strong>
                    {#if rec.recommended}
                      <span class="pill good">Recommended</span>
                    {/if}
                  </div>
                  <div class="mono-sub">
                    {rec.candidate.primary_file}
                    {#if rec.candidate.shard_count > 1}
                      ({rec.candidate.shard_count} shards)
                    {/if}
                  </div>
                </td>
                <td class="nowrap">{formatBytes(rec.candidate.total_bytes)}</td>
                <td>
                  <div class="split-bar">
                    <div
                      class="split-resident"
                      style:--pct={`${Math.min(100, Math.max(0, rec.pinned_pct))}%`}
                    ></div>
                  </div>
                  <div class="mono-sub nowrap">{rec.pinned_pct}% VRAM · {100 - rec.pinned_pct}% NVMe</div>
                </td>
                <td class="nowrap">
                  <div>{rec.est_tps_low.toFixed(1)}–{rec.est_tps_high.toFixed(1)} tok/s</div>
                  <div class="mono-sub">load ~{rec.est_load_s.toFixed(1)}s</div>
                </td>
                <td class="nowrap">
                  <span class={["pill", quantVerdictTone(rec.verdict)]}>{rec.verdict}</span>
                </td>
                <td class="nowrap">
                  <div class="row-actions">
                    <button
                      type="button"
                      class="btn primary small-btn"
                      disabled={busyOp !== null}
                      onclick={() => onPull(rec.hf_uri, rec.candidate.quant)}
                    >
                      {pullingUri === rec.hf_uri ? "Pulling…" : "Pull"}
                    </button>
                    <button
                      type="button"
                      class="btn small-btn"
                      onclick={() =>
                        onCopySnippet(
                          "Mesh [[models]] snippet",
                          buildMeshModelSnippet(
                            recommendation.repo_id,
                            recommendation.revision,
                            rec,
                          ),
                        )}
                    >
                      Copy TOML
                    </button>
                    <button
                      type="button"
                      class="btn small-btn"
                      disabled={busyOp !== null}
                      onclick={() => inspectCandidate(rec)}
                    >
                      Inspect
                    </button>
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <section class="panel">
    <h2>GGUF Header Inspector (~256 KiB Range Read)</h2>
    <p class="sub">
      Inspect architecture, MoE experts, hybrid-SSM state, and built-in MTP speculation heads on
      any local file or <code>hf://org/repo:file.gguf</code> URI without downloading weights.
    </p>

    <form class="inspect-form" onsubmit={submitInspect}>
      <input
        type="text"
        aria-label="GGUF path or hf:// URI"
        placeholder="hf://org/repo:model-Q4_K_M.gguf or /path/to/model.gguf"
        bind:value={inspectInput}
        required
      />
      <button type="submit" class="btn primary" disabled={busyOp !== null || !inspectInput.trim()}>
        {busyOp === "Inspect GGUF" ? "Inspecting…" : "Inspect Header"}
      </button>
    </form>

    {#if inspection}
      <div class="inspect-card">
        <div class="badges">
          <span class="pill neutral">arch: {inspection.architecture}</span>
          <span class="pill neutral">GGUF v{inspection.gguf_version}</span>
          {#if inspection.is_moe}
            <span class="pill good">
              MoE {inspection.expert_count ?? "?"}x
              {#if inspection.expert_used_count}
                (top-{inspection.expert_used_count})
              {/if}
            </span>
          {/if}
          {#if inspection.has_mtp}
            <span class="pill good">MTP {inspection.mtp_layers} heads (self-speculation)</span>
          {/if}
          {#if inspection.is_hybrid_ssm}
            <span class="pill warn">Hybrid-SSM (n_rs_seq rollback)</span>
          {/if}
        </div>

        {#if inspection.summary_line}
          <div class="peek"><code>{inspection.summary_line}</code></div>
        {/if}

        <dl class="kv-grid">
          <div>
            <dt>Name</dt>
            <dd>{inspection.name ?? "—"}</dd>
          </div>
          <div>
            <dt>Layers</dt>
            <dd>{inspection.block_count ?? "—"}</dd>
          </div>
          <div>
            <dt>Context Length</dt>
            <dd>{inspection.context_length ?? "—"}</dd>
          </div>
          <div>
            <dt>Embedding Dim</dt>
            <dd>{inspection.embedding_length ?? "—"}</dd>
          </div>
          <div>
            <dt>Tensors / Metadata KV</dt>
            <dd>{inspection.tensor_count} / {inspection.kv_count}</dd>
          </div>
          <div>
            <dt>External Draft Advice</dt>
            <dd>{inspection.has_mtp ? "Built-in MTP ready" : "Recommended for faster streaming"}</dd>
          </div>
        </dl>
      </div>
    {/if}
  </section>
</div>

<style>
  .advisor {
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
  h2 {
    font-size: 1rem;
    font-weight: 600;
    margin: 0;
  }
  .sub {
    color: var(--ls-muted);
    font-size: 0.85rem;
    margin: 0;
  }
  .form {
    display: grid;
    gap: 10px;
  }
  .row-grow {
    align-items: end;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .field {
    display: grid;
    font-size: 0.85rem;
    gap: 4px;
  }
  .field.grow {
    flex: 2 1 260px;
  }
  .field.small {
    flex: 1 1 150px;
  }
  .check {
    align-items: center;
    display: flex;
    font-size: 0.85rem;
    gap: 6px;
    padding: 6px 0;
  }
  input[type="text"],
  input[type="number"] {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    font: inherit;
    font-size: 0.85rem;
    min-width: 0;
    padding: 6px 10px;
  }
  .inspect-form {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .inspect-form input {
    flex: 1 1 280px;
  }
  .quick-picks {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .quick-label {
    color: var(--ls-muted);
    font-size: 0.78rem;
  }
  .chip {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: 999px;
    color: var(--ls-muted);
    cursor: pointer;
    font: inherit;
    font-size: 0.78rem;
    padding: 2px 10px;
  }
  .chip:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  .actions {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: space-between;
  }
  .row-actions {
    display: flex;
    flex-wrap: nowrap;
    gap: 6px;
  }
  .nowrap {
    white-space: nowrap;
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
  .btn.small-btn {
    font-size: 0.78rem;
    padding: 4px 8px;
  }
  input:focus-visible,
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
  .summary-bar {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border-soft);
    border-radius: var(--ls-radius);
    display: flex;
    flex-wrap: wrap;
    font-size: 0.85rem;
    gap: 14px;
    padding: 8px 12px;
  }
  .peek {
    background: var(--ls-panel-strong);
    border-left: 3px solid var(--ls-accent);
    border-radius: var(--ls-radius);
    font-size: 0.85rem;
    padding: 8px 10px;
    word-break: break-word;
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
  tr.recommended td {
    background: var(--ls-panel-strong);
  }
  .quant-cell {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .mono-sub {
    color: var(--ls-muted);
    font-family: monospace;
    font-size: 0.78rem;
    word-break: break-all;
  }
  .split-bar {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border-soft);
    border-radius: 999px;
    height: 8px;
    margin-bottom: 4px;
    min-width: 110px;
    overflow: hidden;
  }
  .split-resident {
    background: var(--ls-good);
    height: 100%;
    width: var(--pct, 0%);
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
  .inspect-card {
    display: grid;
    gap: 10px;
  }
  .badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .kv-grid {
    display: grid;
    gap: 10px 14px;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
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
  }
</style>
