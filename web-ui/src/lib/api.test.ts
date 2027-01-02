import { describe, expect, it } from "vitest";
import rustContracts from "../../tests/fixtures/rust-contracts.json";
import {
  buildCachedModelTomlSnippet,
  buildMeshModelSnippet,
  checkVerdictLabel,
  checkVerdictTone,
  errorMessage,
  formatBytes,
  formatGiB,
  formatMiB,
  formatSpeed,
  isValidAttachUrl,
  metricsUrlFromEndpoint,
  quantVerdictTone,
  stateLabel,
  stateTone,
  type CacheDeleteResponse,
  type CacheListResponse,
  type CheckResponse,
  type InspectResponse,
  type MetricsResponse,
  type PullResponse,
  type RecommendResponse,
  type RegisterCachedResponse,
  type SearchHfResponse,
  type SmokeTestResponse,
  type StatusResponse,
  type TuneResponse,
  type UnloadResponse,
} from "./api";

describe("api formatting & status helpers", () => {
  it("formats state labels and tones", () => {
    expect(stateLabel("idle_0mb_vram")).toBe("Idle · 0 MB VRAM");
    expect(stateTone("idle_0mb_vram")).toBe("good");
    expect(stateTone("loaded")).toBe("warn");
    expect(stateTone("downloading")).toBe("warn");
    expect(stateTone("error")).toBe("bad");
    expect(stateTone("custom")).toBe("neutral");
  });

  it("maps preflight and quant verdicts cleanly", () => {
    expect(checkVerdictLabel("resident_vram")).toBe("Fits in VRAM");
    expect(checkVerdictLabel("probe_failed")).toBe("Probe Failed");
    expect(checkVerdictTone("resident_vram")).toBe("good");
    expect(checkVerdictTone("ok")).toBe("good");
    expect(checkVerdictTone("no_direct_io")).toBe("warn");
    expect(checkVerdictTone("slow_storage")).toBe("bad");
    expect(checkVerdictTone("probe_failed")).toBe("bad");

    expect(quantVerdictTone("RESIDENT")).toBe("good");
    expect(quantVerdictTone("GOOD")).toBe("good");
    expect(quantVerdictTone("SLOW")).toBe("warn");
    expect(quantVerdictTone("VERY_SLOW")).toBe("bad");
    expect(quantVerdictTone("TOO_SLOW_DISK")).toBe("bad");
    expect(quantVerdictTone("Hybrid Stream")).toBe("good");
    expect(quantVerdictTone("Heavy Stream")).toBe("warn");
    expect(quantVerdictTone("Too Slow")).toBe("bad");
  });

  it("formats bytes, GiB, MiB, and speeds", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024 * 1024 * 1024 * 8.5)).toBe("8.50 GiB");
    expect(formatBytes(null)).toBe("—");
    expect(formatGiB(8.37)).toBe("8.37 GiB");
    expect(formatGiB(14.2)).toBe("14.2 GiB");
    expect(formatMiB(512)).toBe("512 MiB");
    expect(formatMiB(6144)).toBe("6.0 GiB");
    expect(formatSpeed(850)).toBe("850 MiB/s");
    expect(formatSpeed(3200)).toBe("3.13 GiB/s");
    expect(formatSpeed(0)).toBe("—");
  });

  it("derives Prometheus /metrics URL and Mesh [[models]] TOML snippet", () => {
    expect(metricsUrlFromEndpoint("http://127.0.0.1:41234/v1")).toBe(
      "http://127.0.0.1:41234/metrics",
    );
    expect(metricsUrlFromEndpoint("http://127.0.0.1:41234/v1/")).toBe(
      "http://127.0.0.1:41234/metrics",
    );
    const rec = rustContracts.recommend.candidates[0]!;
    const snippet = buildMeshModelSnippet(
      rustContracts.recommend.repo_id,
      rustContracts.recommend.revision,
      rec,
    );
    expect(snippet).toContain("[[models]]");
    expect(snippet).toContain(`model = "${rustContracts.recommend.repo_id}"`);
    expect(snippet).toContain('provider = "layerstream"');
    expect(snippet).toContain(`variant = "${rec.candidate.primary_file}"`);
    expect(snippet).not.toContain("[models.source]");

    const pinnedSnippet = buildMeshModelSnippet(
      rustContracts.recommend.repo_id,
      "review-branch",
      rec,
    );
    expect(pinnedSnippet).toContain("[models.source]");
    expect(pinnedSnippet).toContain('revision = "review-branch"');

    // Escapes Windows backslashes and quotes/newlines cleanly as TOML basic strings.
    const winSnippet = buildCachedModelTomlSnippet("C:\\Users\\alice\\cache", "org/model.gguf");
    expect(winSnippet).toContain('args = ["--model", "C:\\\\Users\\\\alice\\\\cache/org/model.gguf"]');

    const quotedSnippet = buildMeshModelSnippet('org/repo"evil\nkey=1', "main", rec);
    expect(quotedSnippet).toContain('model = "org/repo\\"evil\\nkey=1"');
    expect(quotedSnippet).not.toContain("\nkey=1");
  });

  it("validates attach-mode URLs matching Rust normalize_attach_url", () => {
    expect(isValidAttachUrl("http://127.0.0.1:8080/v1")).toBe(true);
    expect(isValidAttachUrl("https://gpu-box.lan:8443/v1")).toBe(true);
    expect(isValidAttachUrl("http://[::1]:8080/v1")).toBe(true);
    expect(isValidAttachUrl("")).toBe(false);
    expect(isValidAttachUrl("ftp://127.0.0.1:8080/v1")).toBe(false);
    expect(isValidAttachUrl("http://user:pass@127.0.0.1:8080/v1")).toBe(false);
    expect(isValidAttachUrl("http://user@127.0.0.1:8080/v1")).toBe(false);
    expect(isValidAttachUrl("http://127.0.0.1:8080/v1?x=1")).toBe(false);
    expect(isValidAttachUrl("http://127.0.0.1:8080/v1#frag")).toBe(false);
    expect(isValidAttachUrl("http://:8080/v1")).toBe(false);
    expect(isValidAttachUrl("http://127.0.0.1:8080/v1\\bad")).toBe(false);
    expect(isValidAttachUrl("http://127.0.0.1:8080/v1 with space")).toBe(false);
  });

  it("extracts error messages from Error, object, and string inputs", () => {
    expect(errorMessage(new Error("boom"))).toBe("boom");
    expect(errorMessage("plain failure")).toBe("plain failure");
    expect(errorMessage({ message: "rpc error" })).toBe("rpc error");
  });

  it("matches Rust lockstep contract fixtures", () => {
    const status: StatusResponse = rustContracts.status;
    const check: CheckResponse = rustContracts.check;
    const unload: UnloadResponse = rustContracts.unload;
    const inspect: InspectResponse = rustContracts.inspect;
    const recommend: RecommendResponse = rustContracts.recommend;
    const tune: TuneResponse = rustContracts.tune;
    const cacheList: CacheListResponse = rustContracts.cache_list;
    const cacheDelete: CacheDeleteResponse = rustContracts.cache_delete;
    const pull: PullResponse = rustContracts.pull;
    const smokeTest: SmokeTestResponse = rustContracts.smoke_test;
    const searchHf: SearchHfResponse = rustContracts.search_hf;
    const registerCached: RegisterCachedResponse = rustContracts.register_cached;
    const metrics: MetricsResponse = rustContracts.metrics;

    expect(rustContracts.manifest_ops).toEqual([
      "status",
      "check",
      "unload",
      "inspect",
      "recommend",
      "tune",
      "cache_list",
      "cache_delete",
      "pull",
      "smoke_test",
      "search_hf",
      "register_cached",
      "metrics",
    ]);
    expect(status.plugin_name).toBe("layerstream");
    expect(check.hardware_fingerprint).toBe(tune.hardware_fingerprint);
    expect(unload.loaded).toBe(false);
    expect(inspect.architecture).toBe("qwen2");
    expect(inspect.has_mtp).toBe(true);
    expect(recommend.candidates.length).toBeGreaterThan(0);
    expect(cacheList.entries[0]?.active).toBe(true);
    expect(cacheDelete.freed_gib).toBe(4.0);
    expect(pull.shard_count).toBe(1);
    expect(smokeTest.decode_tok_s).toBeGreaterThan(0);
    expect(searchHf.items[0]?.id).toContain("GGUF");
    expect(registerCached.model.id).toBe("qwen2.5-14b-q4_k_m");
    expect(metrics.metrics_url).toMatch(/\/metrics$/);
  });
});
