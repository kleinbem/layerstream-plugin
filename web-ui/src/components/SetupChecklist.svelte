<script lang="ts">
  import type { CheckResponse, StatusResponse } from "../lib/api";

  let {
    status,
    check,
    busyOp,
    onOpenAdvisor,
    onRunTuneSave,
    onOpenTuning,
    onCopySnippet,
  }: {
    status: StatusResponse | null;
    check: CheckResponse | null;
    busyOp: string | null;
    onOpenAdvisor: () => void;
    onRunTuneSave: () => void;
    onOpenTuning: () => void;
    onCopySnippet: (label: string, text: string) => void;
  } = $props();

  const noModels = $derived(status !== null && status.models.length === 0);
  const needsTuning = $derived(status !== null && !status.tuned_profile_loaded);
  const storageIssue = $derived.by(() => {
    if (!check) return null;
    return (
      check.models.find(
        (m) =>
          m.verdict === "no_direct_io" ||
          m.verdict === "slow_storage" ||
          m.verdict === "probe_failed",
      ) ?? null
    );
  });

  const starterStanza = $derived.by(() => {
    const pluginName = JSON.stringify(status?.plugin_name ?? "layerstream");
    return `[[plugin]]\nname = ${pluginName}\nexclusive_gpu = true  # evicts on_demand native models during LayerStream requests\n\n[plugin.settings]\nidle_timeout_secs = 0  # reap worker synchronously before EOF for exclusive_gpu\n\n[[models]]\nmodel = "unsloth/Qwen3-30B-A3B-GGUF"\nprovider = ${pluginName}\nvariant = "Qwen3-30B-A3B-Q4_K_M.gguf"`;
  });
</script>

{#if noModels || needsTuning || storageIssue}
  <section class="checklist" aria-label="Setup checklist">
    <div class="checklist-hdr">
      <h3>Readiness Checklist</h3>
      <span class="sub">Recommended actions for peak NVMe layer-streaming performance.</span>
    </div>

    <div class="items">
      {#if noModels}
        <div class="item">
          <div class="item-body">
            <strong>Register or pull your first GGUF model</strong>
            <p>
              Use <strong>Model Advisor</strong> to search Hugging Face, pull a quant, and activate
              it from <strong>Model Cache</strong> — or add a persistent stanza to
              <code>~/.mesh-llm/config.toml</code>:
            </p>
            <pre class="snippet">{starterStanza}</pre>
          </div>
          <div class="btn-group">
            <button type="button" class="btn primary" onclick={onOpenAdvisor}>
              Open Model Advisor
            </button>
            <button
              type="button"
              class="btn"
              onclick={() => onCopySnippet("Starter [[models]] stanza", starterStanza)}
            >
              Copy TOML
            </button>
          </div>
        </div>
      {/if}

      {#if needsTuning}
        <div class="item">
          <div class="item-body">
            <strong>Save an I/O scheduling profile for this host</strong>
            <p>
              No persisted storage tuning profile was found for
              <code>{status?.hardware_profile.label}</code>. Run a short quality-preserving
              <code>O_DIRECT</code> sweep to optimize thread count and batching automatically.
            </p>
          </div>
          <div class="btn-group">
            <button
              type="button"
              class="btn primary"
              disabled={busyOp !== null}
              onclick={onRunTuneSave}
            >
              {busyOp === "I/O benchmark" ? "Tuning…" : "Run I/O Tuning Sweep"}
            </button>
            <button type="button" class="btn" onclick={onOpenTuning}>
              Open I/O Tuning
            </button>
          </div>
        </div>
      {/if}

      {#if storageIssue}
        <div class="item">
          <div class="item-body">
            <strong>
              {storageIssue.verdict === "slow_storage"
                ? `Slow storage detected for ${storageIssue.id}`
                : storageIssue.verdict === "probe_failed"
                  ? `Storage probe failed for ${storageIssue.id}`
                  : `O_DIRECT inactive for ${storageIssue.id}`}
            </strong>
            <p>
              {storageIssue.warning ??
                "Buffered page-cache reads can stall NVMe layer streaming. Verify the cache sits on local NVMe and re-run the I/O sweep."}
            </p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn" onclick={onOpenTuning}>
              Inspect I/O Tuning
            </button>
          </div>
        </div>
      {/if}
    </div>
  </section>
{/if}

<style>
  .checklist {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-warn);
    border-radius: var(--ls-radius-lg);
    display: grid;
    gap: 12px;
    padding: 14px 16px;
  }
  .checklist-hdr {
    align-items: baseline;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
  }
  .checklist-hdr h3 {
    color: var(--ls-warn);
    font-size: 1rem;
    font-weight: 600;
    margin: 0;
  }
  .sub {
    color: var(--ls-muted);
    font-size: 0.85rem;
  }
  .items {
    display: grid;
    gap: 12px;
  }
  .item {
    align-items: flex-start;
    border-top: 1px solid var(--ls-border-soft);
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: space-between;
    padding-top: 12px;
  }
  .item-body {
    display: grid;
    flex: 1;
    gap: 6px;
    min-width: 240px;
  }
  .item-body strong {
    font-size: 0.9rem;
  }
  .item-body p {
    color: var(--ls-muted);
    font-size: 0.85rem;
    margin: 0;
  }
  .snippet {
    background: var(--ls-bg);
    border: 1px solid var(--ls-border-soft);
    border-radius: var(--ls-radius);
    font-size: 0.85rem;
    margin: 0;
    overflow-x: auto;
    padding: 10px 12px;
  }
  .btn-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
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
  .btn:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
  .btn:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
</style>
