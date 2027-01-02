import type { MeshPluginUiHost } from "../host-contract";

export async function callTool<T = Record<string, unknown>>(
  host: MeshPluginUiHost,
  tool: string,
  args: Readonly<Record<string, unknown>> = {},
  signal?: AbortSignal,
): Promise<T> {
  return (await host.network.json(`tools/${tool}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(args),
    signal,
  })) as T;
}

export type StatusTone = "good" | "warn" | "bad" | "neutral";
export type ResidencyState = "idle_0mb_vram" | "loaded" | "downloading" | "error";
export type HardwareProfileOverride = "auto" | "edge" | "balanced" | "performance";

export type NegotiatedCaps = {
  readonly model_assets: boolean;
  readonly plugin_status: boolean;
};

export type ModelStatusEntry = {
  readonly id: string;
  readonly path: string;
  readonly architecture: string;
  readonly n_layers: number;
  readonly context_length: number | null;
  readonly file_bytes: number;
  readonly file_gib: number;
  readonly has_draft: boolean;
  readonly has_mtp: boolean;
};

export type HardwareProfileSummary = {
  readonly label: string;
  readonly memory_tier: string;
  readonly topology: string;
  readonly storage: string;
  readonly backend: string;
  readonly recommended_n_batch: number;
  readonly recommended_io_threads: number;
  readonly recommended_cpu_embeddings: boolean;
  readonly recommended_stream_head: boolean;
};

export type TuneCandidateResult = {
  readonly prefer_direct_io: boolean;
  readonly io_threads: number;
  readonly direct_io_active: boolean;
  readonly measured_mib_per_s: number;
  readonly elapsed_ms: number;
  readonly cache_influenced: boolean;
};

export type TunedProfile = {
  readonly schema_version: number;
  readonly fingerprint: string;
  readonly hardware_label: string;
  readonly best_n_batch: number;
  readonly best_io_threads: number;
  readonly best_prefer_direct_io: boolean;
  readonly measured_mib_per_s: number;
  readonly candidates: readonly TuneCandidateResult[];
};

export type InferenceTelemetry = {
  readonly requests_total: number;
  readonly last_model_id: string | null;
  readonly last_prompt_tokens: number;
  readonly last_completion_tokens: number;
  readonly last_elapsed_secs: number;
  readonly last_decode_tok_s: number;
  readonly last_io_mib_s: number;
  readonly last_resident_layers: number;
  readonly last_total_layers: number;
  readonly last_finish_reason: string | null;
  readonly last_updated_unix_secs: number | null;
};

export type StatusResponse = {
  readonly plugin_name: string;
  readonly version: string;
  readonly endpoint_url: string;
  readonly state: ResidencyState | string;
  readonly loaded: boolean;
  readonly worker_isolated: boolean;
  readonly worker_pid: number | null;
  readonly loading_status: string | null;
  readonly loading_error: string | null;
  readonly idle_timeout_secs: number;
  readonly vram_budget_auto: boolean;
  readonly vram_budget_mb: number;
  readonly kv_cache_type: string;
  readonly prefer_direct_io: boolean;
  readonly io_threads: number | null;
  readonly cache_dir: string;
  readonly hardware_profile: HardwareProfileSummary;
  readonly tuned_profile_loaded: boolean;
  readonly tuned_profile: TunedProfile | null;
  readonly models: readonly ModelStatusEntry[];
  readonly telemetry: InferenceTelemetry;
  readonly negotiated_capabilities: NegotiatedCaps;
};

export type CheckModelVerdict = {
  readonly id: string;
  readonly path: string;
  readonly size_gib: number;
  readonly fits_in_vram: boolean;
  readonly storage_mib_s: number;
  readonly direct_io: boolean;
  readonly est_base_tps: number;
  readonly verdict:
    | "resident_vram"
    | "ok"
    | "no_direct_io"
    | "slow_storage"
    | "probe_failed"
    | string;
  readonly warning: string | null;
};

export type CheckResponse = {
  readonly use_gpu: boolean;
  readonly gpu_free_mib: number | null;
  readonly gpu_total_mib: number | null;
  readonly cache_dir: string;
  readonly cache_storage_mib_s: number | null;
  readonly hardware_profile: HardwareProfileSummary;
  readonly hardware_fingerprint: string;
  readonly tuned_profile_loaded: boolean;
  readonly models: readonly CheckModelVerdict[];
};

export type UnloadResponse = {
  readonly unloaded: boolean;
  readonly loaded: boolean;
  readonly worker_isolated: boolean;
};

export type InspectResponse = {
  readonly gguf_version: number;
  readonly tensor_count: number;
  readonly kv_count: number;
  readonly architecture: string;
  readonly name: string | null;
  readonly block_count: number | null;
  readonly context_length: number | null;
  readonly embedding_length: number | null;
  readonly expert_count: number | null;
  readonly expert_used_count: number | null;
  readonly mtp_layers: number;
  readonly has_mtp: boolean;
  readonly is_moe: boolean;
  readonly is_hybrid_ssm: boolean;
  readonly file_type: number | null;
  readonly quantization_version: number | null;
  readonly summary_line?: string;
};

export type HfGgufCandidate = {
  readonly primary_file: string;
  readonly quant: string;
  readonly total_bytes: number;
  readonly shard_count: number;
};

export type QuantRecommendation = {
  readonly candidate: HfGgufCandidate;
  readonly hf_uri: string;
  readonly verdict: string;
  readonly pinned_pct: number;
  readonly est_load_s: number;
  readonly est_tps_low: number;
  readonly est_tps_high: number;
  readonly recommended: boolean;
  readonly score: number;
};

export type RecommendResponse = {
  readonly repo_id: string;
  readonly revision: string;
  readonly free_vram_gib: number;
  readonly vram_fallback: boolean;
  readonly storage_mib_s: number;
  readonly draft_enabled: boolean;
  readonly header_peek: string | null;
  readonly candidates: readonly QuantRecommendation[];
};

export type TuneResponse = {
  readonly mode: string;
  readonly hardware_profile: HardwareProfileSummary;
  readonly hardware_fingerprint: string;
  readonly tuning_dir: string;
  readonly saved_path: string | null;
  readonly profile: TunedProfile | null;
};

export type CacheEntry = {
  readonly relative_path: string;
  readonly filename: string;
  readonly size_bytes: number;
  readonly size_gib: number;
  readonly modified_unix_secs: number | null;
  readonly active: boolean;
};

export type CacheListResponse = {
  readonly cache_dir: string;
  readonly total_bytes: number;
  readonly total_gib: number;
  readonly entry_count: number;
  readonly entries: readonly CacheEntry[];
};

export type CacheDeleteResponse = {
  readonly deleted: string;
  readonly freed_bytes: number;
  readonly freed_gib: number;
};

export type PullResponse = {
  readonly spec: string;
  readonly local_path: string;
  readonly shard_count: number;
  readonly total_bytes: number;
  readonly total_gib: number;
};

export type SmokeTestResponse = {
  readonly model: string;
  readonly reply: string;
  readonly prompt_tokens: number;
  readonly completion_tokens: number;
  readonly finish_reason: string | null;
  readonly elapsed_secs: number;
  readonly decode_tok_s: number;
  readonly io_mib_s: number;
  readonly resident_layers: number;
  readonly total_layers: number;
};

export type HfSearchItem = {
  readonly id: string;
  readonly downloads: number;
  readonly likes: number;
  readonly pipeline_tag?: string | null;
  readonly gated: boolean;
  readonly url: string;
};

export type SearchHfResponse = {
  readonly query: string;
  readonly items: readonly HfSearchItem[];
};

export type RegisterCachedResponse = {
  readonly model: ModelStatusEntry;
  readonly already_registered: boolean;
};

export type MetricsResponse = {
  readonly endpoint_url: string;
  readonly metrics_url: string;
  readonly text: string;
  readonly requests_total: number;
  readonly loaded: boolean;
  readonly worker_isolated: boolean;
  readonly worker_pid: number | null;
};

export type SmokeHistoryEntry = {
  readonly id: number;
  readonly prompt: string;
  readonly result: SmokeTestResponse;
};

/**
 * Validate an optional attach-mode base URL matching Rust's `normalize_attach_url`:
 * `http://` or `https://`, non-empty host, no embedded credentials, query, fragment,
 * backslashes, or whitespace/control characters.
 */
export function isValidAttachUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/[\s\u0000-\u001f\u007f\\?#]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    if (!parsed.hostname) return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;
    // Reject bare `user@host` (even with empty password) that `URL` strips or normalizes.
    const afterScheme = trimmed.slice(trimmed.indexOf("://") + 3);
    const authority = afterScheme.split("/")[0] ?? "";
    if (!authority || authority.includes("@")) return false;
    return true;
  } catch {
    return false;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

export function stateLabel(state: string): string {
  switch (state) {
    case "idle_0mb_vram":
      return "Idle · 0 MB VRAM";
    case "loaded":
      return "Active Worker";
    case "downloading":
      return "Preparing Models";
    case "error":
      return "Error";
    default:
      return state;
  }
}

export function stateTone(state: string): StatusTone {
  switch (state) {
    case "idle_0mb_vram":
      return "good";
    case "loaded":
    case "downloading":
      return "warn";
    case "error":
      return "bad";
    default:
      return "neutral";
  }
}

export function checkVerdictLabel(verdict: string): string {
  switch (verdict) {
    case "resident_vram":
      return "Fits in VRAM";
    case "ok":
      return "Ready to Stream";
    case "no_direct_io":
      return "No O_DIRECT";
    case "slow_storage":
      return "Slow Storage";
    case "probe_failed":
      return "Probe Failed";
    default:
      return verdict;
  }
}

export function checkVerdictTone(verdict: string): StatusTone {
  switch (verdict) {
    case "resident_vram":
    case "ok":
      return "good";
    case "no_direct_io":
      return "warn";
    case "slow_storage":
    case "probe_failed":
      return "bad";
    default:
      return "neutral";
  }
}

export function quantVerdictTone(verdict: string): StatusTone {
  const upper = verdict.trim().toUpperCase();
  if (
    upper === "RESIDENT" ||
    upper === "GOOD" ||
    upper.includes("VRAM") ||
    upper.includes("FIT") ||
    upper.includes("HYBRID")
  ) {
    return "good";
  }
  if (
    upper === "VERY_SLOW" ||
    upper === "TOO_SLOW_DISK" ||
    upper.includes("TOO SLOW") ||
    upper.includes("TOO_SLOW") ||
    upper.includes("OOM")
  ) {
    return "bad";
  }
  if (upper === "SLOW" || upper.includes("HEAVY") || upper.includes("STREAM") || upper.includes("WARN")) {
    return "warn";
  }
  return "neutral";
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB", "TiB"] as const;
  let value = bytes / 1024;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx += 1;
  }
  return `${value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${units[unitIdx]}`;
}

export function formatGiB(gib: number | null | undefined): string {
  if (gib == null || !Number.isFinite(gib) || gib < 0) return "—";
  return `${gib >= 10 ? gib.toFixed(1) : gib.toFixed(2)} GiB`;
}

export function formatMiB(mib: number | null | undefined): string {
  if (mib == null || !Number.isFinite(mib) || mib < 0) return "—";
  if (mib >= 1024) return `${(mib / 1024).toFixed(1)} GiB`;
  return `${Math.round(mib)} MiB`;
}

export function formatSpeed(mibPerSec: number | null | undefined): string {
  if (mibPerSec == null || !Number.isFinite(mibPerSec) || mibPerSec <= 0) return "—";
  if (mibPerSec >= 1024) return `${(mibPerSec / 1024).toFixed(2)} GiB/s`;
  return `${Math.round(mibPerSec)} MiB/s`;
}

export function formatUnixTime(unixSecs: number | null | undefined): string {
  if (!unixSecs || !Number.isFinite(unixSecs)) return "—";
  try {
    return new Date(unixSecs * 1000).toLocaleString();
  } catch {
    return String(unixSecs);
  }
}

export function metricsUrlFromEndpoint(endpointUrl: string): string {
  const trimmed = endpointUrl.replace(/\/+$/, "");
  if (trimmed.endsWith("/v1")) {
    return `${trimmed.slice(0, -3)}/metrics`;
  }
  return `${trimmed}/metrics`;
}

export function buildMeshModelSnippet(
  repoId: string,
  revision: string,
  rec: QuantRecommendation,
): string {
  const lines = [
    "[[models]]",
    `model = ${JSON.stringify(repoId)}`,
    'provider = "layerstream"',
    `variant = ${JSON.stringify(rec.candidate.primary_file)}`,
  ];
  const rev = revision.trim();
  if (rev && rev !== "main") {
    lines.push("[models.source]");
    lines.push(`revision = ${JSON.stringify(rev)}`);
  }
  return lines.join("\n");
}

export function joinCachePath(cacheDir: string, relativePath: string): string {
  const base = cacheDir.replace(/[\\/]+$/, "");
  return base ? `${base}/${relativePath}` : relativePath;
}

export function buildCachedModelTomlSnippet(cacheDir: string, relativePath: string): string {
  const fullPath = joinCachePath(cacheDir, relativePath);
  return `[[plugin]]\nname = "layerstream"\nargs = ["--model", ${JSON.stringify(fullPath)}]`;
}
