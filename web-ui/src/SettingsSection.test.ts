import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  MeshPluginUiHost,
  PluginWebUiConfigMutationRequest,
  PluginWebUiConfigSectionRaw,
} from "./host-contract";
import SettingsSection from "./SettingsSection.svelte";

function makeSettingsHost(initialSettings: Record<string, unknown> = {}) {
  const mutations: PluginWebUiConfigMutationRequest[] = [];
  const toasts: { title: string; description?: string; tone?: string }[] = [];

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
      json: vi.fn(),
    },
    config: {
      visible: {
        plugin: "layerstream",
        settings: initialSettings,
      },
      requestMutation: vi.fn(async (req) => {
        mutations.push(req);
        return {
          plugin: "layerstream",
          settings: { ...initialSettings, ...(req.settings ?? {}) },
        };
      }),
    },
    navigation: {
      navigateTo: vi.fn(),
      openPluginPage: vi.fn(),
    },
    notifications: {
      show: vi.fn((t) => {
        toasts.push(t);
      }),
    },
    state: {
      getSnapshot: () => ({}),
      update: () => ({}),
      subscribe: () => () => {},
    },
  };

  return { host, mutations, toasts };
}

const SECTION: PluginWebUiConfigSectionRaw = {
  id: "settings",
  title: "LayerStream Settings",
  parent_tab: "integrations",
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SettingsSection", () => {
  it("loads visible settings and mutates config via host.config.requestMutation", async () => {
    const { host, mutations, toasts } = makeSettingsHost({
      vram_budget_mb: "auto",
      idle_timeout_secs: 60,
      kv_cache_type: "q8_0",
      low_vram: false,
    });

    render(SettingsSection, { props: { host, section: SECTION } });

    const vramInput = screen.getByLabelText(/VRAM Budget/);
    expect(vramInput).toHaveValue("auto");

    await fireEvent.input(vramInput, { target: { value: "4096" } });
    const saveButtons = screen.getAllByRole("button", { name: "Save" });
    await fireEvent.click(saveButtons[0]!);

    await waitFor(() => {
      expect(mutations).toContainEqual({
        plugin: "layerstream",
        settings: { vram_budget_mb: "4096" },
      });
    });

    const lowVramToggle = screen.getByLabelText(/Enable low-VRAM edge preset/);
    await fireEvent.click(lowVramToggle);

    await waitFor(() => {
      expect(mutations).toContainEqual({
        plugin: "layerstream",
        settings: { low_vram: true },
      });
    });
    expect(toasts.some((t) => t.tone === "success")).toBe(true);
  });

  it("rejects invalid vram_budget_mb without calling requestMutation", async () => {
    const { host, mutations, toasts } = makeSettingsHost({});
    render(SettingsSection, { props: { host, section: SECTION } });

    const vramInput = screen.getByLabelText(/VRAM Budget/);
    await fireEvent.input(vramInput, { target: { value: "not-a-number" } });
    await fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]!);

    expect(mutations).toHaveLength(0);
    expect(toasts.some((t) => t.tone === "error" && t.title === "Invalid VRAM budget")).toBe(true);
  });

  it("keeps empty idle_timeout_secs draft without coercing to 0 and rejects blank save", async () => {
    const { host, mutations, toasts } = makeSettingsHost({ idle_timeout_secs: 60 });
    render(SettingsSection, { props: { host, section: SECTION } });

    const timeoutInput = screen.getByLabelText(/Idle Eviction Timeout/);
    await fireEvent.input(timeoutInput, { target: { value: "" } });
    expect(timeoutInput).toHaveValue(null);

    await fireEvent.click(screen.getAllByRole("button", { name: "Save" })[1]!);
    expect(mutations).toHaveLength(0);
    expect(toasts.some((t) => t.tone === "error" && t.title === "Invalid idle timeout")).toBe(true);

    await fireEvent.input(timeoutInput, { target: { value: "120" } });
    await fireEvent.click(screen.getAllByRole("button", { name: "Save" })[1]!);
    await waitFor(() => {
      expect(mutations).toContainEqual({
        plugin: "layerstream",
        settings: { idle_timeout_secs: 120 },
      });
    });
  });

  it("retains text drafts when save fails while reverting auto-saved toggles", async () => {
    const { host } = makeSettingsHost({
      cache_dir: "/old/cache",
      low_vram: false,
    });
    (host.config.requestMutation as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error("permission denied"),
    );

    render(SettingsSection, { props: { host, section: SECTION } });

    const cacheInput = screen.getByLabelText(/Hugging Face GGUF Cache Directory/);
    await fireEvent.input(cacheInput, { target: { value: "/new/cache/path" } });
    const saveButtons = screen.getAllByRole("button", { name: "Save" });
    await fireEvent.click(saveButtons[saveButtons.length - 2]!);

    await waitFor(() => {
      expect(host.notifications.show).toHaveBeenCalledWith(
        expect.objectContaining({ tone: "error", title: "Failed updating setting" }),
      );
    });
    expect(cacheInput).toHaveValue("/new/cache/path");

    const toggle = screen.getByLabelText(/Enable low-VRAM edge preset/);
    await fireEvent.click(toggle);
    await waitFor(() => {
      expect(toggle).not.toBeChecked();
    });
  });

  it("validates and saves optional attach-mode upstream URL", async () => {
    const { host, mutations, toasts } = makeSettingsHost({});
    render(SettingsSection, { props: { host, section: SECTION } });

    const urlInput = screen.getByLabelText(/Upstream URL/);
    const saveButtons = screen.getAllByRole("button", { name: "Save" });
    const urlSave = saveButtons[saveButtons.length - 1]!;

    for (const invalid of [
      "ftp://bad-host",
      "http://user:pass@127.0.0.1:8080/v1",
      "http://127.0.0.1:8080/v1?x=1",
      "http://127.0.0.1:8080/v1#frag",
      "http://:8080/v1",
    ]) {
      await fireEvent.input(urlInput, { target: { value: invalid } });
      await fireEvent.click(urlSave);
    }
    expect(mutations).toHaveLength(0);
    expect(toasts.filter((t) => t.tone === "error" && t.title === "Invalid upstream URL")).toHaveLength(5);

    await fireEvent.input(urlInput, { target: { value: "  http://127.0.0.1:8080/v1  " } });
    await fireEvent.click(urlSave);
    await waitFor(() => {
      expect(mutations).toContainEqual({
        plugin: "layerstream",
        settings: { url: "http://127.0.0.1:8080/v1" },
      });
    });
    // Trimmed draft clears cleanly once saved instead of staying padded in the input.
    expect(urlInput).toHaveValue("http://127.0.0.1:8080/v1");
  });

  it("does not fire notifications when unmounted while save is in flight", async () => {
    let resolveMutation!: (val: { plugin: string; settings: Record<string, unknown> }) => void;
    const { host, toasts } = makeSettingsHost({ cache_dir: "/old" });
    (host.config.requestMutation as ReturnType<typeof vi.fn>).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveMutation = resolve;
        }),
    );

    const { unmount } = render(SettingsSection, { props: { host, section: SECTION } });
    const cacheInput = screen.getByLabelText(/Hugging Face GGUF Cache Directory/);
    await fireEvent.input(cacheInput, { target: { value: "/new" } });
    const saveButtons = screen.getAllByRole("button", { name: "Save" });
    await fireEvent.click(saveButtons[saveButtons.length - 2]!);

    unmount();
    resolveMutation({ plugin: "layerstream", settings: { cache_dir: "/new" } });
    await Promise.resolve();
    expect(toasts).toHaveLength(0);
  });
});
