<script lang="ts">
  import { onMount } from "svelte";
  import type {
    MeshPluginUiContributionSubject,
    MeshPluginUiHost,
  } from "../host-contract";
  import { callTool, type StatusResponse } from "../lib/api";
  import { themeStyleVars } from "../lib/theme";

  let {
    host,
    subject,
  }: {
    host: MeshPluginUiHost;
    subject: MeshPluginUiContributionSubject;
  } = $props();

  let status = $state.raw<StatusResponse | null>(null);

  const badge = $derived.by(
    (): { readonly label: string; readonly tone: "good" | "warn" | "bad" | "neutral" } => {
      if (!status) return { label: "LayerStream", tone: "neutral" };
      if (status.state === "error") return { label: "LayerStream · Error", tone: "bad" };
      if (status.loaded) {
        const tps =
          status.telemetry.last_decode_tok_s > 0
            ? ` · ${status.telemetry.last_decode_tok_s.toFixed(1)} tok/s`
            : "";
        return { label: `LayerStream · Loaded${tps}`, tone: "warn" };
      }
      return { label: "LayerStream · 0 MB Idle", tone: "good" };
    },
  );

  const tooltip = $derived(
    subject.slot === "logs_request"
      ? `Open LayerStream console (request ${subject.requestId})`
      : "Open LayerStream console",
  );

  onMount(() => {
    const controller = new AbortController();
    void callTool<StatusResponse>(host, "status", {}, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) status = res;
      })
      .catch(() => {
        // Non-fatal: keep compact fallback pill.
      });
    return () => controller.abort();
  });
</script>

<span class="contrib" style={themeStyleVars(host.appearance)}>
  <button
    type="button"
    class={["pill-btn", badge.tone]}
    title={tooltip}
    onclick={() => host.navigation.openPluginPage("streaming")}
  >
    {badge.label}
  </button>
</span>

<style>
  .contrib {
    align-items: center;
    display: inline-flex;
  }
  .pill-btn {
    background: var(--ls-panel);
    border: 1px solid var(--ls-border);
    border-radius: 999px;
    color: var(--ls-fg);
    cursor: pointer;
    font: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 2px 10px;
    white-space: nowrap;
  }
  .pill-btn.good {
    border-color: var(--ls-good);
    color: var(--ls-good);
  }
  .pill-btn.warn {
    border-color: var(--ls-warn);
    color: var(--ls-warn);
  }
  .pill-btn.bad {
    border-color: var(--ls-bad);
    color: var(--ls-bad);
  }
  .pill-btn:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
</style>
