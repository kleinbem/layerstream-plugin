<script lang="ts">
  import {
    formatSpeed,
    type HardwareProfileOverride,
    type TuneCandidateResult,
    type TuneResponse,
  } from "../lib/api";

  let {
    tune,
    busyOp,
    onRunTune,
  }: {
    tune: TuneResponse | null;
    busyOp: string | null;
    onRunTune: (args: {
      mode: "inspect" | "run";
      profile: HardwareProfileOverride;
      model?: string;
      no_save: boolean;
    }) => void;
  } = $props();

  let profileOverride = $state<HardwareProfileOverride>("auto");
  let modelPathInput = $state("");
  let noSave = $state(false);

  const hasCacheInfluence = $derived(
    tune?.profile?.candidates.some((c) => c.cache_influenced) ?? false,
  );
  const isDryRunResult = $derived(
    Boolean(tune && tune.mode === "run" && !tune.saved_path && tune.profile),
  );

  function isWinnerCandidate(c: TuneCandidateResult): boolean {
    const profile = tune?.profile;
    return (
      profile !== null &&
      profile !== undefined &&
      c.prefer_direct_io === profile.best_prefer_direct_io &&
      c.io_threads === profile.best_io_threads
    );
  }

  function triggerBenchmark(event: SubmitEvent): void {
    event.preventDefault();
    onRunTune({
      mode: "run",
      profile: profileOverride,
      model: modelPathInput.trim() || undefined,
      no_save: noSave,
    });
  }
</script>

<div class="tuning">
  <section class="panel">
    <div class="panel-hdr">
      <div>
        <h2>Quality-Preserving I/O Scheduling Benchmark</h2>
        <p class="sub">
          Sweeps <code>O_DIRECT</code> vs buffered reads and I/O thread counts to pick the fastest
          streaming schedule for your host storage without altering model outputs.
        </p>
      </div>
      {#if tune}
        <span class="pill neutral">Fingerprint: {tune.hardware_fingerprint}</span>
      {/if}
    </div>

    <form class="form" onsubmit={triggerBenchmark}>
      <div class="row">
        <label class="field">
          <span>Profile Override</span>
          <select bind:value={profileOverride}>
            <option value="auto">auto</option>
            <option value="edge">edge</option>
            <option value="balanced">balanced</option>
            <option value="performance">performance</option>
          </select>
        </label>
        <label class="field grow">
          <span>Optional Local GGUF Path (defaults to probe file in cache_dir)</span>
          <input
            type="text"
            placeholder="/path/to/model.gguf"
            bind:value={modelPathInput}
          />
        </label>
      </div>

      <div class="actions">
        <label class="check">
          <input type="checkbox" bind:checked={noSave} />
          <span>Dry run (do not persist profile)</span>
        </label>
        <button type="submit" class="btn primary" disabled={busyOp !== null}>
          {busyOp === "I/O benchmark" ? "Running Sweep…" : "Run I/O Benchmark"}
        </button>
      </div>
    </form>
  </section>

  {#if tune}
    <section class="panel">
      <div class="panel-hdr">
        <div>
          <h2>
            {isDryRunResult ? "Unsaved Benchmark Result (Dry Run)" : "Saved Hardware Tuning Profile"}
          </h2>
          <p class="sub">
            {#if isDryRunResult}
              Measured without saving (profile directory: <code>{tune.tuning_dir}</code>).
            {:else}
              Profile directory: <code>{tune.tuning_dir}</code>
              {#if tune.saved_path}
                · Saved to <code>{tune.saved_path}</code>
              {/if}
            {/if}
          </p>
        </div>
        <span class={["pill", isDryRunResult ? "warn" : tune.profile ? "good" : "neutral"]}>
          {isDryRunResult ? "Dry Run" : tune.profile ? "Tuned" : "Using Heuristics"}
        </span>
      </div>

      {#if hasCacheInfluence}
        <div class="notice warn" role="status">
          One or more buffered candidates appeared OS page-cache influenced; O_DIRECT measurements
          reflect true cold NVMe streaming throughput.
        </div>
      {/if}

      {#if tune.profile}
        <dl class="kv-grid">
          <div>
            <dt>Best Throughput</dt>
            <dd><strong>{formatSpeed(tune.profile.measured_mib_per_s)}</strong></dd>
          </div>
          <div>
            <dt>Best I/O Mode</dt>
            <dd>{tune.profile.best_prefer_direct_io ? "O_DIRECT" : "Buffered pread"}</dd>
          </div>
          <div>
            <dt>Best I/O Threads</dt>
            <dd>{tune.profile.best_io_threads}</dd>
          </div>
          <div>
            <dt>Best n_batch</dt>
            <dd>{tune.profile.best_n_batch}</dd>
          </div>
        </dl>

        {#if tune.profile.candidates.length > 0}
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Requested I/O</th>
                  <th>O_DIRECT Active</th>
                  <th>Threads</th>
                  <th>Throughput</th>
                  <th>Elapsed</th>
                  <th>Cache Flag</th>
                </tr>
              </thead>
              <tbody>
                {#each tune.profile.candidates as c (`${c.prefer_direct_io}-${c.io_threads}`)}
                  <tr class={{ winner: isWinnerCandidate(c) }}>
                    <td class="nowrap">
                      {c.prefer_direct_io ? "O_DIRECT" : "Buffered"}
                      {#if isWinnerCandidate(c)}
                        <span class="pill good">Best</span>
                      {/if}
                    </td>
                    <td class="nowrap">
                      <span class={["pill", c.direct_io_active ? "good" : "neutral"]}>
                        {c.direct_io_active ? "Yes" : "No"}
                      </span>
                    </td>
                    <td class="nowrap">{c.io_threads}</td>
                    <td class="nowrap"><strong>{formatSpeed(c.measured_mib_per_s)}</strong></td>
                    <td class="nowrap">{c.elapsed_ms} ms</td>
                    <td class="nowrap">
                      {#if c.cache_influenced}
                        <span class="pill warn">Page-cache</span>
                      {:else}
                        <span class="pill good">Cold I/O</span>
                      {/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      {:else}
        <p class="empty">
          No saved tuning profile for <code>{tune.hardware_profile.label}</code> yet. Run the I/O
          benchmark above to measure and persist optimal streaming parameters.
        </p>
      {/if}
    </section>
  {/if}
</div>

<style>
  .tuning {
    display: grid;
    gap: 14px;
  }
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
  .panel-hdr > div {
    flex: 1 1 320px;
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
  .form {
    display: grid;
    gap: 10px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .field {
    display: grid;
    flex: 1 1 180px;
    font-size: 0.85rem;
    gap: 4px;
  }
  .field.grow {
    flex: 2 1 280px;
  }
  input[type="text"],
  select {
    background: var(--ls-panel);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    font: inherit;
    font-size: 0.85rem;
    min-width: 0;
    padding: 6px 10px;
  }
  .actions {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: space-between;
  }
  .check {
    align-items: center;
    display: flex;
    font-size: 0.85rem;
    gap: 6px;
  }
  .btn {
    background: var(--ls-panel);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    cursor: pointer;
    font: inherit;
    font-size: 0.85rem;
    padding: 6px 12px;
  }
  .btn.primary {
    background: var(--ls-accent);
    border-color: var(--ls-accent);
    color: var(--ls-accent-ink);
  }
  input:focus-visible,
  select:focus-visible,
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
  .notice.warn {
    border: 1px solid var(--ls-warn);
    border-radius: var(--ls-radius);
    color: var(--ls-warn);
    font-size: 0.85rem;
    padding: 8px 12px;
  }
  .kv-grid {
    display: grid;
    gap: 10px;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    margin: 0;
  }
  dt {
    color: var(--ls-muted);
    font-size: 0.78rem;
    font-weight: 600;
  }
  dd {
    font-size: 0.9rem;
    margin: 2px 0 0;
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
  tr.winner td {
    background: var(--ls-panel);
  }
  .nowrap {
    white-space: nowrap;
  }
  th,
  td {
    border-bottom: 1px solid var(--ls-border-soft);
    padding: 10px;
    text-align: left;
  }
  th {
    color: var(--ls-muted);
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }
  .pill {
    border: 1px solid var(--ls-border);
    border-radius: 999px;
    display: inline-flex;
    font-size: 0.78rem;
    font-weight: 600;
    margin-left: 6px;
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
