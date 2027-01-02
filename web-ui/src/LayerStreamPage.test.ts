import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import rustContracts from "../tests/fixtures/rust-contracts.json";
import type { MeshPluginUiHost, PluginWebUiPageRaw } from "./host-contract";
import LayerStreamPage from "./LayerStreamPage.svelte";
import LogsStreamingContribution from "./components/LogsStreamingContribution.svelte";
import { UI_MODE_STORAGE_KEY } from "./lib/view-mode";

function createMockHost(
  toolHandler: (tool: string, args: Record<string, unknown>) => Promise<unknown>,
): {
  host: MeshPluginUiHost;
  toasts: { title: string; description?: string; tone?: string }[];
  calls: { tool: string; args: Record<string, unknown> }[];
} {
  const toasts: { title: string; description?: string; tone?: string }[] = [];
  const calls: { tool: string; args: Record<string, unknown> }[] = [];

  const host: MeshPluginUiHost = {
    plugin: { name: "layerstream" },
    page: { id: "streaming", label: "LayerStream", route: "streaming" },
    appearance: {
      theme: "dark",
      accent: "blue",
      density: "comfortable",
      panelStyle: "glass",
      tokens: {
        background: "#0f1115",
        foreground: "#eef2f6",
        panel: "#151821",
        panelStrong: "#1c202c",
        border: "#2c3242",
        borderSoft: "#222736",
        accent: "#3b82f6",
        accentInk: "#ffffff",
        good: "#22c55e",
        warn: "#f59e0b",
        bad: "#ef4444",
        radius: "8px",
        radiusLarge: "12px",
      },
    },
    network: {
      fetchPlugin: vi.fn(),
      json: vi.fn(async (path: string, init?: RequestInit) => {
        const tool = path.replace(/^tools\//, "");
        const parsed = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        calls.push({ tool, args: parsed });
        return toolHandler(tool, parsed);
      }),
    },
    config: {
      visible: { plugin: "layerstream", settings: {} },
      requestMutation: vi.fn(async () => ({ plugin: "layerstream", settings: {} })),
    },
    navigation: {
      navigateTo: vi.fn(),
      openPluginPage: vi.fn(),
    },
    notifications: {
      show: vi.fn((toast) => {
        toasts.push(toast);
      }),
    },
    state: {
      getSnapshot: () => ({}),
      update: () => ({}),
      subscribe: () => () => {},
    },
  };

  return { host, toasts, calls };
}

const PAGE: PluginWebUiPageRaw = {
  id: "streaming",
  label: "LayerStream",
  route: "streaming",
  host_header: false,
};

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("LayerStreamPage", () => {
  it("renders status KPIs, models, and runs preflight check + unload", async () => {
    let loaded = true;
    const { host, calls } = createMockHost(async (tool) => {
      if (tool === "status") {
        return {
          ...rustContracts.status,
          state: loaded ? "loaded" : "idle_0mb_vram",
          loaded,
          worker_pid: loaded ? 4242 : null,
        };
      }
      if (tool === "check") return rustContracts.check;
      if (tool === "smoke_test") return rustContracts.smoke_test;
      if (tool === "unload") {
        loaded = false;
        return rustContracts.unload;
      }
      throw new Error(`unexpected tool ${tool}`);
    });

    render(LayerStreamPage, { props: { host, page: PAGE } });

    await waitFor(() => {
      expect(screen.getByText("edge-unified-cuda-nvme")).toBeInTheDocument();
    });
    expect(screen.getAllByText("qwen2.5-14b-q4_k_m").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/PID 4242/)).toBeInTheDocument();

    await fireEvent.click(screen.getByRole("button", { name: "Run Preflight Check" }));
    await waitFor(() => {
      expect(screen.getByText("Hardware & Storage Preflight")).toBeInTheDocument();
    });

    await fireEvent.click(screen.getByLabelText("Disable thinking"));
    await fireEvent.click(screen.getByRole("button", { name: "Run Smoke Test" }));
    await waitFor(() => {
      expect(screen.getByText(rustContracts.smoke_test.reply)).toBeInTheDocument();
    });
    expect(
      calls.some((c) => c.tool === "smoke_test" && c.args.enable_thinking === false),
    ).toBe(true);

    await fireEvent.click(screen.getByRole("button", { name: "Unload to 0 MB VRAM" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "unload")).toBe(true);
    });
    await waitFor(() => {
      expect(host.notifications.show).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Worker evicted to 0 MB VRAM",
          tone: "success",
        }),
      );
    });
    expect(screen.queryByText("Worker evicted to 0 MB VRAM")).not.toBeInTheDocument();
  });

  it("switches to Model Advisor and runs recommend + inspect", async () => {
    const { host, calls } = createMockHost(async (tool) => {
      if (tool === "status") return rustContracts.status;
      if (tool === "recommend") return rustContracts.recommend;
      if (tool === "pull") return rustContracts.pull;
      if (tool === "cache_list") return rustContracts.cache_list;
      if (tool === "inspect") {
        return {
          gguf_version: 3,
          tensor_count: 579,
          kv_count: 28,
          architecture: "qwen2",
          name: "Qwen2.5-14B-Instruct",
          block_count: 48,
          context_length: 32768,
          embedding_length: 5120,
          expert_count: 64,
          expert_used_count: 8,
          mtp_layers: 1,
          has_mtp: true,
          is_moe: true,
          is_hybrid_ssm: false,
          file_type: 15,
          quantization_version: 2,
          summary_line: "arch=qwen2 | layers=48 | MoE=64x (top-8) | MTP=1",
        };
      }
      throw new Error(`unexpected tool ${tool}`);
    });

    render(LayerStreamPage, { props: { host, page: PAGE } });
    await waitFor(() => expect(screen.getByText("Overview")).toBeInTheDocument());

    await fireEvent.click(screen.getByRole("tab", { name: "Model Advisor" }));
    const repoInput = screen.getByPlaceholderText("Qwen/Qwen2.5-14B-Instruct-GGUF");
    await fireEvent.input(repoInput, { target: { value: "Qwen/Qwen2.5-14B-Instruct-GGUF" } });

    // Enter numeric VRAM and NVMe overrides, submit, then clear both and re-submit.
    const vramOverride = screen.getByLabelText("Free VRAM Override (GiB)");
    const nvmeOverride = screen.getByLabelText("NVMe Override (MiB/s)");
    await fireEvent.input(vramOverride, { target: { value: "12" } });
    await fireEvent.input(nvmeOverride, { target: { value: "3500" } });
    await fireEvent.click(screen.getByRole("button", { name: "Recommend Quants" }));

    await waitFor(() => {
      expect(screen.getByText("Q4_K_M")).toBeInTheDocument();
    });
    const firstRecCall = calls.find((c) => c.tool === "recommend");
    expect(firstRecCall?.args.free_ram_gb).toBe(12);
    expect(firstRecCall?.args.nvme_mib_s).toBe(3500);

    await fireEvent.input(vramOverride, { target: { value: "" } });
    await fireEvent.input(nvmeOverride, { target: { value: "" } });
    await fireEvent.click(screen.getByRole("button", { name: "Recommend Quants" }));
    await waitFor(() => {
      const recCalls = calls.filter((c) => c.tool === "recommend");
      expect(recCalls.length).toBe(2);
      expect(recCalls[1]?.args.free_ram_gb).toBeUndefined();
      expect(recCalls[1]?.args.nvme_mib_s).toBeUndefined();
    });
    expect(screen.getByText("Recommended")).toBeInTheDocument();

    await fireEvent.click(screen.getByRole("button", { name: "Inspect" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "inspect")).toBe(true);
      expect(screen.getByText(/MTP 1 heads/)).toBeInTheDocument();
    });

    await fireEvent.click(screen.getByRole("button", { name: "Pull" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "pull")).toBe(true);
      expect(calls.some((c) => c.tool === "cache_list")).toBe(true);
    });
  });

  it("preserves warning and updates local cache list when post-delete refresh fails, and labels dry-run tuning", async () => {
    let listCalls = 0;
    const { host } = createMockHost(async (tool, args) => {
      if (tool === "status") return rustContracts.status;
      if (tool === "cache_list") {
        listCalls += 1;
        if (listCalls > 1) throw new Error("disk busy");
        return {
          ...rustContracts.cache_list,
          entry_count: 1,
          entries: [
            {
              relative_path: "old--model@main/stale.gguf",
              filename: "stale.gguf",
              size_bytes: 4_294_967_296,
              size_gib: 4.0,
              modified_unix_secs: 1_750_000_000,
              active: false,
            },
          ],
        };
      }
      if (tool === "cache_delete") return rustContracts.cache_delete;
      if (tool === "tune") {
        return {
          ...rustContracts.tune,
          mode: args.mode === "run" ? "run" : "inspect",
          saved_path: null,
        };
      }
      throw new Error(`unexpected tool ${tool}`);
    });

    render(LayerStreamPage, { props: { host, page: PAGE } });
    await waitFor(() => expect(screen.getByText("Overview")).toBeInTheDocument());

    await fireEvent.click(screen.getByRole("button", { name: "Advanced" }));
    await fireEvent.click(screen.getByRole("tab", { name: "Model Cache" }));
    await waitFor(() => expect(screen.getByText("stale.gguf")).toBeInTheDocument());

    await fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));

    await waitFor(() => {
      expect(screen.getByText("Deleted cached model (refresh failed)")).toBeInTheDocument();
    });
    expect(screen.queryByText("stale.gguf")).not.toBeInTheDocument();

    // Verify dry-run tuning displays Unsaved Benchmark Result label rather than Saved Profile.
    await fireEvent.click(screen.getByRole("tab", { name: "I/O Tuning" }));
    await waitFor(() => expect(screen.getByText("Saved Hardware Tuning Profile")).toBeInTheDocument());
    await fireEvent.click(screen.getByLabelText(/Dry run/));
    await fireEvent.click(screen.getByRole("button", { name: "Run I/O Benchmark" }));
    await waitFor(() => {
      expect(screen.getByText("Unsaved Benchmark Result (Dry Run)")).toBeInTheDocument();
      expect(screen.getByText("Dry Run")).toBeInTheDocument();
    });
  });

  it("unlocks Cache and I/O Tuning tabs in Advanced mode and requires confirm before delete", async () => {
    const cacheEntries = [
      ...rustContracts.cache_list.entries,
      {
        relative_path: "old--model@main/stale.gguf",
        filename: "stale.gguf",
        size_bytes: 4_294_967_296,
        size_gib: 4.0,
        modified_unix_secs: 1_750_000_000,
        active: false,
      },
    ];
    let deleted = false;
    const { host, calls } = createMockHost(async (tool) => {
      if (tool === "status") return rustContracts.status;
      if (tool === "cache_list") {
        return {
          ...rustContracts.cache_list,
          entry_count: deleted ? 1 : 2,
          entries: deleted ? rustContracts.cache_list.entries : cacheEntries,
        };
      }
      if (tool === "cache_delete") {
        deleted = true;
        return rustContracts.cache_delete;
      }
      if (tool === "tune") return rustContracts.tune;
      throw new Error(`unexpected tool ${tool}`);
    });

    render(LayerStreamPage, { props: { host, page: PAGE } });
    await waitFor(() => expect(screen.getByText("Overview")).toBeInTheDocument());

    // Simple mode hides Cache and I/O Tuning tabs.
    expect(screen.queryByRole("tab", { name: "Model Cache" })).not.toBeInTheDocument();

    await fireEvent.click(screen.getByRole("button", { name: "Advanced" }));
    expect(window.localStorage.getItem(UI_MODE_STORAGE_KEY)).toBe("advanced");

    await fireEvent.click(screen.getByRole("tab", { name: "Model Cache" }));
    await waitFor(() => expect(screen.getByText("stale.gguf")).toBeInTheDocument());

    // Active entry omits Delete; stale entry requires two-step confirm.
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(1);
    await fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(calls.some((c) => c.tool === "cache_delete")).toBe(false);

    await fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "cache_delete")).toBe(true);
    });

    await fireEvent.click(screen.getByRole("tab", { name: "I/O Tuning" }));
    await waitFor(() => {
      expect(screen.getByText("Saved Hardware Tuning Profile")).toBeInTheDocument();
    });
  });

  it("searches Hugging Face GGUF repos, activates cached models, shows readiness checklist, and loads live Prometheus metrics", async () => {
    let tuned = false;
    const { host, calls } = createMockHost(async (tool) => {
      if (tool === "status") {
        return {
          ...rustContracts.status,
          tuned_profile_loaded: tuned,
          tuned_profile: tuned ? rustContracts.status.tuned_profile : null,
        };
      }
      if (tool === "search_hf") return rustContracts.search_hf;
      if (tool === "recommend") return rustContracts.recommend;
      if (tool === "metrics") return rustContracts.metrics;
      if (tool === "register_cached") return rustContracts.register_cached;
      if (tool === "inspect") {
        return {
          gguf_version: 3,
          tensor_count: 100,
          kv_count: 24,
          architecture: "qwen2",
          name: "Qwen2.5-14B",
          block_count: 48,
          context_length: 32768,
          embedding_length: 5120,
          expert_count: null,
          expert_used_count: null,
          mtp_layers: 0,
          has_mtp: false,
          is_moe: false,
          is_hybrid_ssm: false,
          file_type: 15,
          quantization_version: 2,
          summary_line: "arch=qwen2 | layers=48",
        };
      }
      if (tool === "cache_list") {
        return {
          ...rustContracts.cache_list,
          entry_count: 1,
          entries: [{ ...rustContracts.cache_list.entries[0], active: false }],
        };
      }
      if (tool === "tune") {
        tuned = true;
        return rustContracts.tune;
      }
      throw new Error(`unexpected tool ${tool}`);
    });

    render(LayerStreamPage, { props: { host, page: PAGE } });
    await waitFor(() => expect(screen.getByText("Readiness Checklist")).toBeInTheDocument());

    await fireEvent.click(screen.getByRole("button", { name: "Run I/O Tuning Sweep" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "tune" && c.args.mode === "run")).toBe(true);
    });

    // Switch to Advanced and load live Prometheus /metrics snapshot.
    await fireEvent.click(screen.getByRole("button", { name: "Advanced" }));
    await fireEvent.click(screen.getByRole("button", { name: "Load Live Metrics" }));
    await waitFor(() => {
      expect(screen.getByText(/layerstream_requests_total 12/)).toBeInTheDocument();
    });

    // Activate & inspect a cached GGUF from Model Cache.
    await fireEvent.click(screen.getByRole("tab", { name: "Model Cache" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Activate" })).toBeInTheDocument());
    await fireEvent.click(screen.getByRole("button", { name: "Activate" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "register_cached")).toBe(true);
    });

    await fireEvent.click(screen.getByRole("button", { name: "Inspect" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "inspect")).toBe(true);
    });

    // Search Hugging Face GGUF repos in Model Advisor and trigger recommend on click.
    await fireEvent.click(
      screen.getByRole("button", { name: /Browse Hugging Face GGUF Repos/ }),
    );
    await fireEvent.click(screen.getByRole("button", { name: "Search Hub" }));
    await waitFor(() => {
      expect(screen.getByText("Qwen/Qwen2.5-14B-Instruct-GGUF")).toBeInTheDocument();
    });
    await fireEvent.click(screen.getByRole("button", { name: "Analyze Quants" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "recommend")).toBe(true);
    });
  });

  it("renders LogsStreamingContribution pill and opens LayerStream page on click", async () => {
    const { host } = createMockHost(async (tool) => {
      if (tool === "status") return rustContracts.status;
      throw new Error(`unexpected tool ${tool}`);
    });

    render(LogsStreamingContribution, {
      props: {
        host,
        subject: { slot: "logs_request", requestId: "req-42", exchangeId: "ex-9" },
      },
    });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "LayerStream · 0 MB Idle" })).toBeInTheDocument();
    });
    await fireEvent.click(screen.getByRole("button", { name: "LayerStream · 0 MB Idle" }));
    expect(host.navigation.openPluginPage).toHaveBeenCalledWith("streaming");
  });

  it("downgrades post-unload feedback to warning when status refresh fails", async () => {
    let statusCalls = 0;
    const { host } = createMockHost(async (tool) => {
      if (tool === "status") {
        statusCalls += 1;
        if (statusCalls > 1) throw new Error("socket closed");
        return { ...rustContracts.status, loaded: true, state: "loaded" };
      }
      if (tool === "unload") return rustContracts.unload;
      throw new Error(`unexpected tool ${tool}`);
    });

    render(LayerStreamPage, { props: { host, page: PAGE } });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Unload to 0 MB VRAM" })).toBeInTheDocument();
    });

    await fireEvent.click(screen.getByRole("button", { name: "Unload to 0 MB VRAM" }));
    await waitFor(() => {
      expect(screen.getByText("Worker evicted to 0 MB VRAM (refresh failed)")).toBeInTheDocument();
    });
  });
});
