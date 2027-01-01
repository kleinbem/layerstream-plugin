import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import rustContracts from "../tests/fixtures/rust-contracts.json";
import type { MeshPluginUiHost, PluginWebUiPageRaw } from "./host-contract";
import LayerStreamPage from "./LayerStreamPage.svelte";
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
    expect(screen.getByText("qwen2.5-14b-q4_k_m")).toBeInTheDocument();
    expect(screen.getByText(/PID 4242/)).toBeInTheDocument();

    await fireEvent.click(screen.getByRole("button", { name: "Run Preflight Check" }));
    await waitFor(() => {
      expect(screen.getByText("Hardware & Storage Preflight")).toBeInTheDocument();
    });

    await fireEvent.click(screen.getByRole("button", { name: "Unload to 0 MB VRAM" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "unload")).toBe(true);
    });
    await waitFor(() => {
      expect(screen.getByText("Worker evicted to 0 MB VRAM")).toBeInTheDocument();
    });
  });

  it("switches to Model Advisor and runs recommend + inspect", async () => {
    const { host, calls } = createMockHost(async (tool) => {
      if (tool === "status") return rustContracts.status;
      if (tool === "recommend") return rustContracts.recommend;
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
    await fireEvent.click(screen.getByRole("button", { name: "Recommend Quants" }));

    await waitFor(() => {
      expect(screen.getByText("Q4_K_M")).toBeInTheDocument();
    });
    expect(screen.getByText("Recommended")).toBeInTheDocument();

    await fireEvent.click(screen.getByRole("button", { name: "Inspect" }));
    await waitFor(() => {
      expect(calls.some((c) => c.tool === "inspect")).toBe(true);
      expect(screen.getByText(/MTP 1 heads/)).toBeInTheDocument();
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

    // Active entry is protected; stale entry requires two-step confirm.
    expect(screen.getByText("In use")).toBeInTheDocument();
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
});
