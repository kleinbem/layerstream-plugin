<script lang="ts">
  import { onMount } from "svelte";
  import type { MeshPluginUiHost, PluginWebUiPageRaw } from "./host-contract";
  import {
    callTool,
    errorMessage,
    formatGiB,
    formatMiB,
    formatSpeed,
    stateLabel,
    stateTone,
    type CacheDeleteResponse,
    type CacheListResponse,
    type CheckResponse,
    type HardwareProfileOverride,
    type HfSearchItem,
    type InspectResponse,
    type MetricsResponse,
    type PullResponse,
    type RecommendResponse,
    type RegisterCachedResponse,
    type SearchHfResponse,
    type SmokeHistoryEntry,
    type SmokeTestResponse,
    type StatusResponse,
    type TuneResponse,
    type UnloadResponse,
  } from "./lib/api";
  import { themeStyleVars } from "./lib/theme";
  import {
    UI_MODE_STORAGE_KEY,
    loadUiViewMode,
    saveUiViewMode,
    type UiViewMode,
  } from "./lib/view-mode";
  import AdvisorTab from "./components/AdvisorTab.svelte";
  import CacheTab from "./components/CacheTab.svelte";
  import OverviewTab from "./components/OverviewTab.svelte";
  import TuningTab from "./components/TuningTab.svelte";

  let {
    host,
    page,
  }: {
    host: MeshPluginUiHost;
    page: PluginWebUiPageRaw;
  } = $props();

  type TabId = "overview" | "advisor" | "cache" | "tuning";
  type FeedbackBanner = {
    readonly tone: "bad" | "warn";
    readonly title: string;
    readonly detail?: string;
  };

  let viewMode = $state<UiViewMode>(loadUiViewMode());
  let tab = $state<TabId>("overview");
  let loading = $state(true);
  let busyOp = $state<string | null>(null);
  let feedback = $state.raw<FeedbackBanner | null>(null);

  let status = $state.raw<StatusResponse | null>(null);
  let check = $state.raw<CheckResponse | null>(null);
  let smokeTest = $state.raw<SmokeTestResponse | null>(null);
  let smokeHistory = $state.raw<readonly SmokeHistoryEntry[]>([]);
  let metrics = $state.raw<MetricsResponse | null>(null);
  let recommendation = $state.raw<RecommendResponse | null>(null);
  let inspection = $state.raw<InspectResponse | null>(null);
  let hfSearchResults = $state.raw<readonly HfSearchItem[]>([]);
  let pullingUri = $state<string | null>(null);
  let activatingPath = $state<string | null>(null);
  let cache = $state.raw<CacheListResponse | null>(null);
  let tune = $state.raw<TuneResponse | null>(null);

  let mounted = true;
  let nextHistoryId = 1;
  let activeRefreshController: AbortController | null = null;
  let consecutivePollFailures = 0;
  let cacheRequestSeq = 0;
  let tuneInspectSeq = 0;

  function setViewMode(next: UiViewMode): void {
    viewMode = next;
    saveUiViewMode(next);
    if (next === "simple" && (tab === "cache" || tab === "tuning")) {
      tab = "overview";
    }
    if (next === "advanced") {
      if (!cache) void loadCache();
      if (!tune) void loadTuneInspect();
    }
  }

  function notifyFeedback(tone: "good" | "bad" | "warn", title: string, detail?: string): void {
    if (!mounted) return;
    // Transient success notices render in the host top bar; keep inline banners for warnings/errors.
    feedback = tone === "good" ? null : { tone, title, detail };
    host.notifications.show({
      title,
      description: detail,
      tone: tone === "good" ? "success" : tone === "bad" ? "error" : "warning",
    });
  }

  async function refreshStatus(periodic = false): Promise<boolean> {
    if (periodic && (activeRefreshController !== null || document.hidden)) {
      return true;
    }
    activeRefreshController?.abort();
    const controller = new AbortController();
    activeRefreshController = controller;

    try {
      const st = await callTool<StatusResponse>(host, "status", {}, controller.signal);
      if (!mounted || controller.signal.aborted) return false;
      status = st;
      consecutivePollFailures = 0;
      if (feedback?.title === "Refresh failed" || feedback?.title === "Connection interrupted") {
        feedback = null;
      }
      return true;
    } catch (err: unknown) {
      if (!mounted || controller.signal.aborted) return false;
      if (periodic) {
        consecutivePollFailures += 1;
        if (consecutivePollFailures >= 2) {
          feedback = {
            tone: "warn",
            title: "Connection interrupted",
            detail: `Retrying automatically… (${errorMessage(err)})`,
          };
        }
      } else {
        consecutivePollFailures = 0;
        feedback = { tone: "bad", title: "Refresh failed", detail: errorMessage(err) };
      }
      return false;
    } finally {
      if (activeRefreshController === controller) {
        activeRefreshController = null;
      }
      if (mounted && !controller.signal.aborted) {
        loading = false;
      }
    }
  }

  async function loadCache(): Promise<boolean> {
    const seq = ++cacheRequestSeq;
    try {
      const res = await callTool<CacheListResponse>(host, "cache_list", {});
      if (mounted && seq === cacheRequestSeq) cache = res;
      return true;
    } catch (err: unknown) {
      if (mounted && seq === cacheRequestSeq) {
        notifyFeedback("bad", "Cache list failed", errorMessage(err));
      }
      return false;
    }
  }

  async function loadTuneInspect(): Promise<void> {
    const seq = ++tuneInspectSeq;
    try {
      const res = await callTool<TuneResponse>(host, "tune", { mode: "inspect" });
      if (mounted && seq === tuneInspectSeq) tune = res;
    } catch (err: unknown) {
      if (mounted && seq === tuneInspectSeq) {
        notifyFeedback("bad", "Tuning inspect failed", errorMessage(err));
      }
    }
  }

  async function runAction(label: string, fn: () => Promise<void>): Promise<void> {
    busyOp = label;
    feedback = null;
    try {
      await fn();
    } catch (err: unknown) {
      notifyFeedback("bad", `${label} failed`, errorMessage(err));
    } finally {
      if (mounted) busyOp = null;
    }
  }

  function handleUnload(): void {
    void runAction("Unload worker", async () => {
      const res = await callTool<UnloadResponse>(host, "unload", {});
      if (!mounted) return;
      const refreshed = await refreshStatus(false);
      if (!mounted) return;
      const baseTitle = res.unloaded ? "Worker evicted to 0 MB VRAM" : "Already idle at 0 MB VRAM";
      if (refreshed) {
        notifyFeedback("good", baseTitle);
      } else {
        notifyFeedback("warn", `${baseTitle} (refresh failed)`, "Status panel may be stale");
      }
    });
  }

  function handleRunCheck(): void {
    void runAction("Preflight check", async () => {
      const res = await callTool<CheckResponse>(host, "check", {});
      if (!mounted) return;
      check = res;
      notifyFeedback("good", "Preflight check complete", res.hardware_profile.label);
    });
  }

  function handleRecommend(args: {
    repo: string;
    revision?: string;
    free_ram_gb?: number;
    nvme_mib_s?: number;
    no_draft: boolean;
  }): void {
    void runAction("Quant advisor", async () => {
      const res = await callTool<RecommendResponse>(host, "recommend", args);
      if (!mounted) return;
      recommendation = res;
      notifyFeedback(
        "good",
        `Ranked ${res.candidates.length} quant(s)`,
        `${res.repo_id}@${res.revision}`,
      );
    });
  }

  function handleInspect(spec: string): void {
    void runAction("Inspect GGUF", async () => {
      const res = await callTool<InspectResponse>(host, "inspect", { spec });
      if (!mounted) return;
      inspection = res;
      notifyFeedback("good", "GGUF header inspected", res.summary_line ?? res.architecture);
    });
  }

  function handleSearchHf(query: string): void {
    void runAction("Search Hugging Face", async () => {
      const res = await callTool<SearchHfResponse>(host, "search_hf", { query, limit: 10 });
      if (!mounted) return;
      hfSearchResults = res.items;
      if (res.items.length === 0) {
        notifyFeedback("warn", "No GGUF repositories found", `Query: ${res.query}`);
      } else {
        notifyFeedback("good", `Found ${res.items.length} GGUF repo(s)`, res.query);
      }
    });
  }

  function handlePull(spec: string, quant: string): void {
    void runAction(`Pull ${quant}`, async () => {
      pullingUri = spec;
      try {
        const res = await callTool<PullResponse>(host, "pull", { spec });
        if (!mounted) return;
        const refreshed = await loadCache();
        if (!mounted) return;
        const detail = `${formatGiB(res.total_gib)} (${res.shard_count} shard${res.shard_count === 1 ? "" : "s"}) — open Model Cache to Activate`;
        if (refreshed) {
          notifyFeedback("good", `Downloaded ${quant}`, detail);
        } else {
          notifyFeedback(
            "warn",
            `Downloaded ${quant} (cache refresh failed)`,
            `${detail}; cache list may be stale`,
          );
        }
      } finally {
        if (mounted) pullingUri = null;
      }
    });
  }

  function handleActivateCache(relativePath: string): void {
    void runAction("Activate cached model", async () => {
      activatingPath = relativePath;
      try {
        const res = await callTool<RegisterCachedResponse>(host, "register_cached", {
          relative_path: relativePath,
        });
        if (!mounted) return;
        const [statusOk, cacheOk] = await Promise.all([refreshStatus(false), loadCache()]);
        if (!mounted) return;
        const title = res.already_registered ? "Model already active" : "Activated cached model";
        const detail = `${res.model.id} (${res.model.architecture}, ${formatGiB(res.model.file_gib)}, 0 MB idle VRAM)`;
        if (statusOk && cacheOk) {
          notifyFeedback("good", title, detail);
        } else {
          notifyFeedback("warn", `${title} (refresh failed)`, `${detail} — view may be stale`);
        }
      } finally {
        if (mounted) activatingPath = null;
      }
    });
  }

  function handleInspectCache(fullPath: string): void {
    tab = "advisor";
    handleInspect(fullPath);
  }

  function handleRefreshMetrics(): void {
    void runAction("Load metrics", async () => {
      const res = await callTool<MetricsResponse>(host, "metrics", {});
      if (!mounted) return;
      metrics = res;
      notifyFeedback("good", "Loaded Prometheus metrics", `${res.requests_total} request(s) served`);
    });
  }

  function handleRunSmokeTest(args: {
    model?: string;
    prompt: string;
    max_tokens: number;
    temperature: number;
    enable_thinking?: boolean;
  }): void {
    void runAction("Smoke test", async () => {
      const res = await callTool<SmokeTestResponse>(host, "smoke_test", args);
      if (!mounted) return;
      smokeTest = res;
      const entry: SmokeHistoryEntry = {
        id: nextHistoryId++,
        prompt: args.prompt,
        result: res,
      };
      smokeHistory = [entry, ...smokeHistory].slice(0, 10);
      const refreshed = await refreshStatus(false);
      if (!mounted) return;
      const detail = `${res.model} · ${res.completion_tokens} tok in ${res.elapsed_secs.toFixed(2)}s (${res.decode_tok_s.toFixed(1)} tok/s)`;
      if (refreshed) {
        notifyFeedback("good", "Smoke test complete", detail);
      } else {
        notifyFeedback("warn", "Smoke test complete (refresh failed)", `${detail} — status may be stale`);
      }
    });
  }

  function handleClearSmokeHistory(): void {
    smokeHistory = [];
  }

  function handleOpenAdvisor(): void {
    selectTab("advisor");
  }

  function handleOpenTuning(): void {
    if (viewMode !== "advanced") {
      setViewMode("advanced");
    }
    selectTab("tuning");
  }

  function handleRunTuneSave(): void {
    handleRunTune({ mode: "run", profile: "auto", no_save: false });
  }

  function handleCopySnippet(label: string, text: string): void {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(text)
        .then(() => notifyFeedback("good", `Copied ${label}`))
        .catch(() => notifyFeedback("warn", `Clipboard unavailable`, text));
    } else {
      notifyFeedback("warn", `Clipboard unavailable`, text);
    }
  }

  function handleDeleteCache(relativePath: string): void {
    void runAction("Delete cached model", async () => {
      const res = await callTool<CacheDeleteResponse>(host, "cache_delete", {
        relative_path: relativePath,
      });
      if (mounted && cache) {
        const remaining = cache.entries.filter((e) => e.relative_path !== relativePath);
        const totalBytes = remaining.reduce((sum, e) => sum + e.size_bytes, 0);
        cache = {
          ...cache,
          entry_count: remaining.length,
          total_bytes: totalBytes,
          total_gib: totalBytes / (1024 * 1024 * 1024),
          entries: remaining,
        };
      }
      const refreshed = await loadCache();
      if (!mounted) return;
      if (refreshed) {
        notifyFeedback(
          "good",
          "Deleted cached model",
          `${res.deleted} (${formatGiB(res.freed_gib)} freed)`,
        );
      } else {
        notifyFeedback(
          "warn",
          "Deleted cached model (refresh failed)",
          `${res.deleted} (${formatGiB(res.freed_gib)} freed) — inventory may be stale`,
        );
      }
    });
  }

  function handleRunTune(args: {
    mode: "inspect" | "run";
    profile: HardwareProfileOverride;
    model?: string;
    no_save: boolean;
  }): void {
    void runAction("I/O benchmark", async () => {
      const res = await callTool<TuneResponse>(host, "tune", args);
      if (!mounted) return;
      tune = res;
      const refreshed = await refreshStatus(false);
      if (!mounted) return;
      const detail = res.saved_path ? `Saved profile to ${res.saved_path}` : "Dry run complete";
      if (refreshed) {
        notifyFeedback("good", "I/O benchmark complete", detail);
      } else {
        notifyFeedback("warn", "I/O benchmark complete (refresh failed)", `${detail} — status may be stale`);
      }
    });
  }

  function selectTab(next: TabId): void {
    tab = next;
    if (next === "cache" && !cache) {
      void loadCache();
    } else if (next === "tuning" && !tune) {
      void loadTuneInspect();
    }
  }

  function handleVisibilityChange(): void {
    if (!document.hidden && mounted) {
      void refreshStatus(true);
    }
  }

  function handleStorageSync(event: StorageEvent): void {
    if (event.key !== UI_MODE_STORAGE_KEY) return;
    const next: UiViewMode = event.newValue === "advanced" ? "advanced" : "simple";
    viewMode = next;
    if (next === "simple" && (tab === "cache" || tab === "tuning")) {
      tab = "overview";
    }
  }

  onMount(() => {
    mounted = true;
    void refreshStatus(false);
    if (viewMode === "advanced") {
      void loadCache();
      void loadTuneInspect();
    }
    const timer = window.setInterval(() => {
      void refreshStatus(true);
    }, 5000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      activeRefreshController?.abort();
    };
  });
</script>

<svelte:document onvisibilitychange={handleVisibilityChange} />
<svelte:window onstorage={handleStorageSync} />

<main class="shell" style={themeStyleVars(host.appearance)}>
  <header class="topbar">
    <div class="title-block">
      <div class="title-row">
        <h1>{page.label || "LayerStream"}</h1>
        {#if status}
          <span class="pill neutral">v{status.version}</span>
          <span class={["pill", stateTone(status.state)]}>{stateLabel(status.state)}</span>
        {/if}
      </div>
      <p class="subtitle">
        Oversized dense &amp; MoE GGUF streaming from NVMe with 0 MB idle VRAM.
      </p>
    </div>

    <div class="controls">
      <div class="mode-switch" role="group" aria-label="Interface complexity">
        <button
          type="button"
          class={["seg", viewMode === "simple" && "active"]}
          aria-pressed={viewMode === "simple"}
          onclick={() => setViewMode("simple")}
        >
          Simple
        </button>
        <button
          type="button"
          class={["seg", viewMode === "advanced" && "active"]}
          aria-pressed={viewMode === "advanced"}
          onclick={() => setViewMode("advanced")}
        >
          Advanced
        </button>
      </div>
      <button
        type="button"
        class="btn"
        disabled={busyOp !== null}
        onclick={() => refreshStatus(false)}
      >
        Refresh
      </button>
    </div>
  </header>

  {#if status}
    <section class="cards" aria-label="LayerStream status summary">
      <article class="card">
        <div class="card-hdr">
          <span class="label">Residency</span>
          <span class={["pill", stateTone(status.state)]}>{stateLabel(status.state)}</span>
        </div>
        <strong class="value">
          {#if status.loaded}
            GPU Worker Warm
          {:else}
            0 MB Idle VRAM
          {/if}
        </strong>
        <span class="hint">
          {#if status.worker_isolated}
            Isolated worker
            {#if status.worker_pid}
              · PID {status.worker_pid}
            {:else}
              · reaped
            {/if}
          {:else}
            In-process runtime
          {/if}
        </span>
      </article>

      <article class="card">
        <div class="card-hdr">
          <span class="label">Hardware Profile</span>
          {#if status.tuned_profile_loaded}
            <span class="pill good">Tuned</span>
          {:else}
            <span class="pill neutral">Auto</span>
          {/if}
        </div>
        <strong class="value">{status.hardware_profile.label}</strong>
        <span class="hint">
          {status.hardware_profile.backend} · {status.hardware_profile.topology} · {status.hardware_profile.storage}
        </span>
      </article>

      <article class="card">
        <div class="card-hdr">
          <span class="label">Last Inference</span>
          {#if status.telemetry.last_io_mib_s > 0}
            <span class="pill neutral">{formatSpeed(status.telemetry.last_io_mib_s)}</span>
          {/if}
        </div>
        <strong class="value">
          {#if status.telemetry.last_decode_tok_s > 0}
            {status.telemetry.last_decode_tok_s.toFixed(1)} tok/s
          {:else}
            —
          {/if}
        </strong>
        <span class="hint">
          {#if status.telemetry.last_model_id}
            {status.telemetry.last_model_id}
            {#if status.telemetry.last_total_layers > 0}
              · {status.telemetry.last_resident_layers}/{status.telemetry.last_total_layers} layers pinned
            {/if}
          {:else}
            {status.telemetry.requests_total} request{status.telemetry.requests_total === 1 ? "" : "s"} served
          {/if}
        </span>
      </article>

      <article class="card">
        <div class="card-hdr">
          <span class="label">Models &amp; Budget</span>
          <span class="pill neutral">KV {status.kv_cache_type}</span>
        </div>
        <strong class="value">
          {status.models.length} model{status.models.length === 1 ? "" : "s"}
        </strong>
        <span class="hint">
          VRAM {status.vram_budget_auto ? "auto" : formatMiB(status.vram_budget_mb)} · idle timeout {status.idle_timeout_secs}s
        </span>
      </article>
    </section>

    {#if status.loading_status}
      <div class="banner warn" role="status">
        <div class="banner-body">
          <strong>Preparing models:</strong>
          <span class="banner-detail">{status.loading_status}</span>
        </div>
      </div>
    {/if}
    {#if status.loading_error}
      <div class="banner bad" role="alert">
        <div class="banner-body">
          <strong>Preparation error:</strong>
          <span class="banner-detail">{status.loading_error}</span>
        </div>
      </div>
    {/if}
  {/if}

  <div class="tabs" role="tablist" aria-label="LayerStream sections">
    <button
      type="button"
      role="tab"
      aria-selected={tab === "overview"}
      class={["tab", tab === "overview" && "active"]}
      onclick={() => selectTab("overview")}
    >
      Overview
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={tab === "advisor"}
      class={["tab", tab === "advisor" && "active"]}
      onclick={() => selectTab("advisor")}
    >
      Model Advisor
    </button>
    {#if viewMode === "advanced"}
      <button
        type="button"
        role="tab"
        aria-selected={tab === "cache"}
        class={["tab", tab === "cache" && "active"]}
        onclick={() => selectTab("cache")}
      >
        Model Cache
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={tab === "tuning"}
        class={["tab", tab === "tuning" && "active"]}
        onclick={() => selectTab("tuning")}
      >
        I/O Tuning
      </button>
    {/if}
  </div>

  {#if feedback}
    <div class={["banner", feedback.tone]} role="status" aria-live="polite">
      <div class="banner-body">
        <strong>{feedback.title}</strong>
        {#if feedback.detail}
          <span class="banner-detail">{feedback.detail}</span>
        {/if}
      </div>
      <button
        type="button"
        class="dismiss"
        aria-label="Dismiss notification"
        onclick={() => (feedback = null)}
      >
        ×
      </button>
    </div>
  {/if}

  {#if loading && !status}
    <div class="loading">Loading LayerStream status…</div>
  {:else if tab === "overview"}
    <OverviewTab
      {status}
      {check}
      {smokeTest}
      {smokeHistory}
      {metrics}
      {viewMode}
      {busyOp}
      onUnload={handleUnload}
      onRunCheck={handleRunCheck}
      onRunSmokeTest={handleRunSmokeTest}
      onClearSmokeHistory={handleClearSmokeHistory}
      onRefreshMetrics={handleRefreshMetrics}
      onOpenAdvisor={handleOpenAdvisor}
      onRunTuneSave={handleRunTuneSave}
      onOpenTuning={handleOpenTuning}
      onCopySnippet={handleCopySnippet}
    />
  {:else if tab === "advisor"}
    <AdvisorTab
      {recommendation}
      {inspection}
      {hfSearchResults}
      {pullingUri}
      {busyOp}
      onSearchHf={handleSearchHf}
      onRecommend={handleRecommend}
      onInspect={handleInspect}
      onPull={handlePull}
      onCopySnippet={handleCopySnippet}
    />
  {:else if tab === "cache"}
    <CacheTab
      {cache}
      {busyOp}
      {activatingPath}
      onRefreshCache={() => void loadCache()}
      onActivateCache={handleActivateCache}
      onInspectCache={handleInspectCache}
      onDeleteCache={handleDeleteCache}
      onCopySnippet={handleCopySnippet}
    />
  {:else}
    <TuningTab {tune} {busyOp} onRunTune={handleRunTune} />
  {/if}
</main>

<style>
  .shell {
    color: var(--ls-fg);
    display: grid;
    gap: 16px;
    width: 100%;
  }
  .topbar {
    align-items: flex-start;
    border-bottom: 1px solid var(--ls-border-soft);
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: space-between;
    padding-bottom: 12px;
  }
  .title-block {
    display: grid;
    gap: 4px;
  }
  .title-row {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  h1 {
    font-size: 1.25rem;
    font-weight: 600;
    margin: 0;
  }
  .subtitle {
    color: var(--ls-muted);
    font-size: 0.85rem;
    margin: 0;
  }
  .controls {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .mode-switch {
    background: var(--ls-panel);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    display: inline-flex;
    padding: 2px;
  }
  .seg {
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--ls-radius);
    color: var(--ls-muted);
    cursor: pointer;
    font: inherit;
    font-size: 0.85rem;
    padding: 4px 10px;
  }
  .seg.active {
    background: var(--ls-panel-strong);
    border-color: var(--ls-border);
    color: var(--ls-fg);
    font-weight: 600;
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
  .cards {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  }
  .card {
    align-content: start;
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius-lg);
    display: grid;
    gap: 8px;
    padding: 14px 16px;
  }
  .card-hdr {
    align-items: center;
    display: flex;
    gap: 8px;
    justify-content: space-between;
  }
  .label {
    color: var(--ls-muted);
    font-size: 0.78rem;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }
  .value {
    font-size: 1rem;
    font-weight: 600;
  }
  .hint {
    color: var(--ls-muted);
    font-size: 0.85rem;
    line-height: 1.4;
  }
  .tabs {
    border-bottom: 1px solid var(--ls-border-soft);
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-bottom: 8px;
  }
  .tab {
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--ls-radius);
    color: var(--ls-muted);
    cursor: pointer;
    font: inherit;
    font-size: 0.9rem;
    padding: 6px 12px;
  }
  .tab.active {
    background: var(--ls-panel-strong);
    border-color: var(--ls-border);
    color: var(--ls-fg);
    font-weight: 600;
  }
  .seg:focus-visible,
  .btn:focus-visible,
  .tab:focus-visible,
  .dismiss:focus-visible {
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
  .banner {
    align-items: center;
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    display: flex;
    font-size: 0.85rem;
    gap: 10px;
    justify-content: space-between;
    padding: 10px 12px;
  }
  .banner.warn {
    border-color: var(--ls-warn);
  }
  .banner.bad {
    border-color: var(--ls-bad);
  }
  .banner-body {
    align-items: baseline;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
  }
  .banner-detail {
    color: var(--ls-muted);
    word-break: break-word;
  }
  .dismiss {
    background: transparent;
    border: 0;
    color: var(--ls-muted);
    cursor: pointer;
    font: inherit;
    font-size: 1rem;
    padding: 0 4px;
  }
  .loading {
    color: var(--ls-muted);
    font-size: 0.9rem;
    padding: 16px 0;
  }
</style>
