<script lang="ts">
  import { onMount } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import type { MeshPluginUiHost, PluginWebUiConfigSectionRaw } from "./host-contract";
  import { errorMessage, isValidAttachUrl } from "./lib/api";
  import { themeStyleVars } from "./lib/theme";

  let {
    host,
    section,
  }: {
    host: MeshPluginUiHost;
    section: PluginWebUiConfigSectionRaw;
  } = $props();

  type SettingKey =
    | "vram_budget_mb"
    | "idle_timeout_secs"
    | "kv_cache_type"
    | "profile"
    | "low_vram"
    | "allow_slow"
    | "draft_model"
    | "cache_dir"
    | "url";

  type SettingValues = {
    vram_budget_mb: string;
    idle_timeout_secs: number;
    kv_cache_type: string;
    profile: string;
    low_vram: boolean;
    allow_slow: boolean;
    draft_model: string;
    cache_dir: string;
    url: string;
  };

  function readSetting<K extends SettingKey>(
    source: Readonly<Record<string, unknown>>,
    key: K,
  ): SettingValues[K] {
    switch (key) {
      case "vram_budget_mb":
        return String(source.vram_budget_mb ?? "auto") as SettingValues[K];
      case "idle_timeout_secs": {
        const raw = Number(source.idle_timeout_secs ?? 60);
        return (Number.isFinite(raw) && raw >= 0 ? Math.trunc(raw) : 60) as SettingValues[K];
      }
      case "kv_cache_type":
        return String(source.kv_cache_type ?? "q8_0") as SettingValues[K];
      case "profile":
        return String(source.profile ?? "auto") as SettingValues[K];
      case "low_vram":
        return Boolean(source.low_vram ?? false) as SettingValues[K];
      case "allow_slow":
        return Boolean(source.allow_slow ?? false) as SettingValues[K];
      case "draft_model":
        return String(source.draft_model ?? "") as SettingValues[K];
      case "cache_dir":
        return String(source.cache_dir ?? "") as SettingValues[K];
      case "url":
        return String(source.url ?? "") as SettingValues[K];
    }
  }

  const AUTO_SAVE_KEYS = new Set<SettingKey>([
    "kv_cache_type",
    "profile",
    "low_vram",
    "allow_slow",
  ]);

  let savedOverrides = $state.raw<Partial<SettingValues>>({});
  let draftOverrides = $state.raw<Partial<SettingValues>>({});
  let idleTimeoutDraft = $state<string | null>(null);
  const savingKeys = new SvelteSet<SettingKey>();
  let mounted = true;

  onMount(() => {
    mounted = true;
    return () => {
      mounted = false;
    };
  });

  const baseline = $derived.by<SettingValues>(() => {
    const visible = host.config.visible.settings ?? {};
    return {
      vram_budget_mb: savedOverrides.vram_budget_mb ?? readSetting(visible, "vram_budget_mb"),
      idle_timeout_secs:
        savedOverrides.idle_timeout_secs ?? readSetting(visible, "idle_timeout_secs"),
      kv_cache_type: savedOverrides.kv_cache_type ?? readSetting(visible, "kv_cache_type"),
      profile: savedOverrides.profile ?? readSetting(visible, "profile"),
      low_vram: savedOverrides.low_vram ?? readSetting(visible, "low_vram"),
      allow_slow: savedOverrides.allow_slow ?? readSetting(visible, "allow_slow"),
      draft_model: savedOverrides.draft_model ?? readSetting(visible, "draft_model"),
      cache_dir: savedOverrides.cache_dir ?? readSetting(visible, "cache_dir"),
      url: savedOverrides.url ?? readSetting(visible, "url"),
    };
  });

  function fieldValue<K extends SettingKey>(key: K): SettingValues[K] {
    const draft = draftOverrides[key];
    return (draft !== undefined ? draft : baseline[key]) as SettingValues[K];
  }

  function setDraft<K extends SettingKey>(key: K, value: SettingValues[K]): void {
    draftOverrides = { ...draftOverrides, [key]: value };
  }

  function clearDraft(key: SettingKey): void {
    if (!(key in draftOverrides)) return;
    const next = { ...draftOverrides };
    delete next[key];
    draftOverrides = next;
  }

  async function saveSetting<K extends SettingKey>(
    key: K,
    submitted: SettingValues[K],
  ): Promise<void> {
    if (key === "vram_budget_mb") {
      const trimmed = String(submitted).trim();
      if (trimmed !== "auto" && !/^\d+$/.test(trimmed)) {
        host.notifications.show({
          title: "Invalid VRAM budget",
          description: 'Enter "auto" or a non-negative integer MiB value.',
          tone: "error",
        });
        return;
      }
    }
    if (key === "idle_timeout_secs") {
      const num = Number(submitted);
      if (!Number.isFinite(num) || num < 0) {
        host.notifications.show({
          title: "Invalid idle timeout",
          description: "Enter 0 or a positive number of seconds.",
          tone: "error",
        });
        return;
      }
    }
    if (key === "url") {
      const trimmed = String(submitted).trim();
      if (trimmed && !isValidAttachUrl(trimmed)) {
        host.notifications.show({
          title: "Invalid upstream URL",
          description:
            "Enter an http:// or https:// base URL without credentials, query, or fragment, or leave empty for local managed mode.",
          tone: "error",
        });
        return;
      }
    }

    savingKeys.add(key);
    try {
      const updated = await host.config.requestMutation({
        plugin: host.plugin.name,
        settings: { [key]: submitted },
      });
      if (!mounted) return;
      const confirmed =
        updated?.settings && Object.hasOwn(updated.settings, key)
          ? readSetting(updated.settings, key)
          : submitted;
      savedOverrides = { ...savedOverrides, [key]: confirmed };
      if (key === "idle_timeout_secs") {
        if (idleTimeoutDraft !== null && idleTimeoutDraft.trim() === String(submitted)) {
          idleTimeoutDraft = null;
        }
      } else {
        const currentDraft = draftOverrides[key];
        const normalizedDraft = typeof currentDraft === "string" ? currentDraft.trim() : currentDraft;
        if (normalizedDraft === submitted) {
          clearDraft(key);
        }
      }
      host.notifications.show({
        title: "LayerStream setting updated",
        description: `${key} = ${String(confirmed)}`,
        tone: "success",
      });
    } catch (err: unknown) {
      if (!mounted) return;
      // Revert auto-saved toggles/selects to the last confirmed value, but retain manual text/number
      // drafts so operators can fix or retry without retyping.
      if (AUTO_SAVE_KEYS.has(key) && draftOverrides[key] === submitted) {
        clearDraft(key);
      }
      host.notifications.show({
        title: "Failed updating setting",
        description: errorMessage(err),
        tone: "error",
      });
    } finally {
      if (mounted) {
        savingKeys.delete(key);
      }
    }
  }
</script>

<section class="settings" style={themeStyleVars(host.appearance)}>
  <header class="hdr">
    <h3>{section.title}</h3>
    <p class="sub">
      Streaming memory budget, idle eviction, KV quantization, and Hugging Face cache defaults.
    </p>
  </header>

  <div class="grid">
    <div class="field">
      <label for="ls-vram-budget">VRAM Budget (<code>auto</code> or MiB)</label>
      <div class="row">
        <input
          id="ls-vram-budget"
          type="text"
          value={fieldValue("vram_budget_mb")}
          placeholder="auto"
          oninput={(e) => setDraft("vram_budget_mb", e.currentTarget.value)}
        />
        <button
          type="button"
          disabled={savingKeys.has("vram_budget_mb")}
          onclick={() => saveSetting("vram_budget_mb", fieldValue("vram_budget_mb").trim())}
        >
          Save
        </button>
      </div>
    </div>

    <div class="field">
      <label for="ls-idle-timeout">Idle Eviction Timeout (seconds, 0 = immediate)</label>
      <div class="row">
        <input
          id="ls-idle-timeout"
          type="number"
          min="0"
          step="1"
          value={idleTimeoutDraft ?? String(baseline.idle_timeout_secs)}
          oninput={(e) => (idleTimeoutDraft = e.currentTarget.value)}
        />
        <button
          type="button"
          disabled={savingKeys.has("idle_timeout_secs")}
          onclick={() => {
            const raw = (idleTimeoutDraft ?? String(baseline.idle_timeout_secs)).trim();
            if (!/^\d+$/.test(raw)) {
              host.notifications.show({
                title: "Invalid idle timeout",
                description: "Enter 0 or a non-negative integer number of seconds.",
                tone: "error",
              });
              return;
            }
            void saveSetting("idle_timeout_secs", Number(raw));
          }}
        >
          Save
        </button>
      </div>
    </div>

    <div class="field">
      <label for="ls-kv-cache">KV Cache Quantization</label>
      <div class="row">
        <select
          id="ls-kv-cache"
          value={fieldValue("kv_cache_type")}
          disabled={savingKeys.has("kv_cache_type")}
          onchange={(e) => {
            const next = e.currentTarget.value;
            setDraft("kv_cache_type", next);
            void saveSetting("kv_cache_type", next);
          }}
        >
          <option value="f16">f16 (full precision)</option>
          <option value="q8_0">q8_0 (balanced default)</option>
          <option value="q4_0">q4_0 (lowest VRAM)</option>
        </select>
      </div>
    </div>

    <div class="field">
      <label for="ls-profile">Hardware Scheduling Profile</label>
      <div class="row">
        <select
          id="ls-profile"
          value={fieldValue("profile")}
          disabled={savingKeys.has("profile")}
          onchange={(e) => {
            const next = e.currentTarget.value;
            setDraft("profile", next);
            void saveSetting("profile", next);
          }}
        >
          <option value="auto">auto (detect hardware)</option>
          <option value="edge">edge (low-VRAM / Jetson)</option>
          <option value="balanced">balanced</option>
          <option value="performance">performance</option>
        </select>
      </div>
    </div>

    <label class="field toggle">
      <input
        type="checkbox"
        checked={fieldValue("low_vram")}
        disabled={savingKeys.has("low_vram")}
        onchange={(e) => {
          const next = e.currentTarget.checked;
          setDraft("low_vram", next);
          void saveSetting("low_vram", next);
        }}
      />
      <span>Enable low-VRAM edge preset (CPU embeddings + streamed output head)</span>
    </label>

    <label class="field toggle">
      <input
        type="checkbox"
        checked={fieldValue("allow_slow")}
        disabled={savingKeys.has("allow_slow")}
        onchange={(e) => {
          const next = e.currentTarget.checked;
          setDraft("allow_slow", next);
          void saveSetting("allow_slow", next);
        }}
      />
      <span>Allow streaming oversized models from slow storage (&lt; 150 MiB/s)</span>
    </label>

    <div class="field">
      <label for="ls-draft-model">Default Speculative Draft Model</label>
      <div class="row">
        <input
          id="ls-draft-model"
          type="text"
          value={fieldValue("draft_model")}
          placeholder="auto, local path, or hf:// URI"
          oninput={(e) => setDraft("draft_model", e.currentTarget.value)}
        />
        <button
          type="button"
          disabled={savingKeys.has("draft_model")}
          onclick={() => saveSetting("draft_model", fieldValue("draft_model").trim())}
        >
          Save
        </button>
      </div>
    </div>

    <div class="field">
      <label for="ls-cache-dir">Hugging Face GGUF Cache Directory</label>
      <div class="row">
        <input
          id="ls-cache-dir"
          type="text"
          value={fieldValue("cache_dir")}
          placeholder="Default: $XDG_CACHE_HOME/layerstream/models"
          oninput={(e) => setDraft("cache_dir", e.currentTarget.value)}
        />
        <button
          type="button"
          disabled={savingKeys.has("cache_dir")}
          onclick={() => saveSetting("cache_dir", fieldValue("cache_dir").trim())}
        >
          Save
        </button>
      </div>
    </div>

    <div class="field">
      <label for="ls-attach-url">Upstream URL (Optional Attach Mode)</label>
      <div class="row">
        <input
          id="ls-attach-url"
          type="text"
          value={fieldValue("url")}
          placeholder="Leave empty for local managed mode, or http://host:8080/v1"
          oninput={(e) => setDraft("url", e.currentTarget.value)}
        />
        <button
          type="button"
          disabled={savingKeys.has("url")}
          onclick={() => saveSetting("url", fieldValue("url").trim())}
        >
          Save
        </button>
      </div>
    </div>
  </div>

  <p class="footnote">
    Settings persist to your Mesh-LLM plugin config and take effect when LayerStream starts or reloads.
  </p>
</section>

<style>
  .settings {
    background: var(--ls-panel-strong);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius-lg);
    color: var(--ls-fg);
    display: grid;
    gap: 12px;
    padding: 14px 16px;
  }
  .hdr h3 {
    font-size: 1rem;
    font-weight: 600;
    margin: 0 0 4px;
  }
  .sub {
    color: var(--ls-muted);
    font-size: 0.85rem;
    margin: 0;
  }
  .grid {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  }
  .footnote {
    border-top: 1px solid var(--ls-border-soft);
    color: var(--ls-muted);
    font-size: 0.78rem;
    margin: 2px 0 0;
    padding-top: 10px;
  }
  .field {
    display: grid;
    font-size: 0.85rem;
    gap: 6px;
  }
  .toggle {
    align-items: center;
    display: flex;
    gap: 8px;
    grid-column: 1 / -1;
  }
  .row {
    display: flex;
    gap: 8px;
  }
  input[type="number"],
  input[type="text"],
  select {
    background: var(--ls-panel);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    flex: 1;
    font: inherit;
    min-width: 0;
    padding: 6px 10px;
  }
  button {
    background: var(--ls-panel);
    border: 1px solid var(--ls-border);
    border-radius: var(--ls-radius);
    color: var(--ls-fg);
    cursor: pointer;
    font: inherit;
    padding: 6px 12px;
  }
  input:focus-visible,
  select:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
</style>
