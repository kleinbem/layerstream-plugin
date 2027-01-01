<script lang="ts">
  import { onMount } from "svelte";
  import type { MeshPluginUiHost, PluginWebUiPageRaw } from "./host-contract";
  import {
    callTool,
    errorMessage,
    formatGiB,
    stateLabel,
    stateTone,
    type CacheDeleteResponse,
    type CacheListResponse,
    type CheckResponse,
    type HardwareProfileOverride,
    type InspectResponse,
    type RecommendResponse,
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
    readonly tone: "good" | "bad" | "warn";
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
  let recommendation = $state.raw<RecommendResponse | null>(null);
  let inspection = $state.raw<InspectResponse | null>(null);
  let cache = $state.raw<CacheListResponse | null>(null);
  let tune = $state.raw<TuneResponse | null>(null);

  let mounted = true;
  let activeRefreshController: AbortController | null = null;
  let consecutivePollFailures = 0;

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
    feedback = { tone, title, detail };
    host.notifications.show({
      title,
      description: detail,
      tone: tone === "good" ? "success" : tone === "bad" ? "error" : "warning",
    });
  }

  async function refreshStatus(periodic = false): Promise<void> {
    if (periodic && (activeRefreshController !== null || document.hidden)) {
      return;
    }
    activeRefreshController?.abort();
    const controller = new AbortController();
    activeRefreshController = controller;

    try {
      const st = await callTool<StatusResponse>(host, "status", {}, controller.signal);
      if (!mounted || controller.signal.aborted) return;
      status = st;
      consecutivePollFailures = 0;
      if (feedback?.title === "Refresh failed" || feedback?.title === "Connection interrupted") {
        feedback = null;
      }
    } catch (err: unknown) {
      if (!mounted || controller.signal.aborted) return;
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
    try {
      const res = await callTool<CacheListResponse>(host, "cache_list", {});
      if (mounted) cache = res;
      return true;
    } catch (err: unknown) {
      if (mounted) {
        notifyFeedback("bad", "Cache list failed", errorMessage(err));
      }
      return false;
    }
  }

  async function loadTuneInspect(): Promise<void> {
    try {
      const res = await callTool<TuneResponse>(host, "tune", { mode: "inspect" });
      if (mounted) tune = res;
    } catch (err: unknown) {
      if (mounted) {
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
      await refreshStatus(false);
      notifyFeedback(
        "good",
        res.unloaded ? "Worker evicted to 0 MB VRAM" : "Already idle at 0 MB VRAM",
      );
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
      await refreshStatus(false);
      notifyFeedback(
        "good",
        "I/O benchmark complete",
        res.saved_path ? `Saved profile to ${res.saved_path}` : "Dry run complete",
      );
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
          <span class={["pill", stateTone(status.state)]}>{stateLabel(status.state)}</span>
          <span class="version">v{status.version}</span>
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
      {viewMode}
      {busyOp}
      onUnload={handleUnload}
      onRunCheck={handleRunCheck}
      onCopySnippet={handleCopySnippet}
    />
  {:else if tab === "advisor"}
    <AdvisorTab
      {recommendation}
      {inspection}
      {busyOp}
      onRecommend={handleRecommend}
      onInspect={handleInspect}
      onCopySnippet={handleCopySnippet}
    />
  {:else if tab === "cache"}
    <CacheTab
      {cache}
      {busyOp}
      onRefreshCache={() => void loadCache()}
      onDeleteCache={handleDeleteCache}
    />
  {:else}
    <TuningTab {tune} {busyOp} onRunTune={handleRunTune} />
  {/if}
</main>

<style>
  .shell {
    background: var(--ls-bg);
    color: var(--ls-fg);
    display: grid;
    gap: 14px;
    padding: 16px;
  }
  .topbar {
    align-items: flex-start;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: space-between;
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
  .version {
    color: var(--ls-muted);
    font-size: 0.78rem;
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
    border: 0;
    border-radius: var(--ls-radius);
    color: var(--ls-muted);
    cursor: pointer;
    font: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 4px 10px;
  }
  .seg.active {
    background: var(--ls-accent);
    color: var(--ls-accent-ink);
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
  .tabs {
    border-bottom: 1px solid var(--ls-border);
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .tab {
    background: transparent;
    border: 0;
    border-bottom: 2px solid transparent;
    color: var(--ls-muted);
    cursor: pointer;
    font: inherit;
    font-size: 0.9rem;
    font-weight: 600;
    padding: 8px 12px;
  }
  .tab.active {
    border-bottom-color: var(--ls-accent);
    color: var(--ls-fg);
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
  .banner.good {
    border-color: var(--ls-good);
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
