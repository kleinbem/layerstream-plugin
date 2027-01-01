//! Quality-preserving per-machine scheduling autotuner (`layerstream tune`).
//!
//! Sweeps storage and I/O scheduling knobs (`prefer_direct_io`, `io_threads`) on a
//! real local file or temporary probe file, records sustained read throughput (MiB/s),
//! combines the winning I/O plan with the detected [`HardwareProfile`], and persists
//! the tuned profile by deterministic hardware fingerprint under
//! `$XDG_CONFIG_HOME/layerstream/tuning/<fingerprint>.json`.
//!
//! Never touches quantization, sampling, expert routing, or model weights.

use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::Instant;

use anyhow::{Context, Result, bail};
use serde::{Deserialize, Serialize};

use crate::gguf_index::{DIRECT_IO_ALIGN, align_down};
use crate::io_reader::{probe_storage_mib_per_s, probe_storage_range_mib_per_s};
use crate::profile::{HardwareProfile, StorageStack};

pub const TUNING_SCHEMA_VERSION: u32 = 1;
const DEFAULT_PROBE_MIB: usize = 32;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TuneCandidateResult {
    pub prefer_direct_io: bool,
    pub io_threads: usize,
    pub direct_io_active: bool,
    pub measured_mib_per_s: f64,
    pub elapsed_ms: u64,
    #[serde(default)]
    pub cache_influenced: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TunedProfile {
    pub schema_version: u32,
    pub fingerprint: String,
    pub hardware_label: String,
    pub best_n_batch: u32,
    pub best_io_threads: usize,
    pub best_prefer_direct_io: bool,
    pub measured_mib_per_s: f64,
    pub candidates: Vec<TuneCandidateResult>,
}

/// Returns the default directory for persisted per-machine tuning profiles
/// (`$XDG_CONFIG_HOME/layerstream/tuning` or `$HOME/.config/layerstream/tuning`).
pub fn default_tuning_dir() -> PathBuf {
    if let Ok(xdg) = std::env::var("XDG_CONFIG_HOME")
        && !xdg.trim().is_empty()
    {
        return PathBuf::from(xdg).join("layerstream").join("tuning");
    }
    if let Ok(home) = std::env::var("HOME")
        && !home.trim().is_empty()
    {
        return PathBuf::from(home)
            .join(".config")
            .join("layerstream")
            .join("tuning");
    }
    std::env::temp_dir().join("layerstream").join("tuning")
}

/// Computes a deterministic, filesystem-safe hardware fingerprint for caching
/// tuned profiles per machine configuration.
pub fn hardware_fingerprint(profile: &HardwareProfile) -> String {
    let ram_gib = profile.total_ram_bytes / (1024 * 1024 * 1024);
    let cores = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(1);
    let raw = format!(
        "{}-{}-{}g-{}c",
        std::env::consts::OS,
        profile.label(),
        ram_gib,
        cores
    );
    raw.chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c.to_ascii_lowercase()
            } else {
                '_'
            }
        })
        .collect()
}

/// Selects the best candidate from a sweep.
///
/// Tie-breaking favors `prefer_direct_io = true` (prevents OS page-cache bloat on
/// 8–16 GB edge devices) when within 5% of buffered throughput, and favors fewer
/// `io_threads` when throughput is within 3% (avoids `dm-crypt` / NVMe queue contention).
pub fn select_best_candidate(
    candidates: &[TuneCandidateResult],
    storage: StorageStack,
) -> Option<&TuneCandidateResult> {
    if candidates.is_empty() {
        return None;
    }

    // Prefer measurements verified as cold storage reads over page-cache-influenced timings.
    // When every candidate is cache-influenced (e.g. macOS without page-cache eviction), keep
    // active direct-I/O candidates ahead of warm buffered reads.
    let eligible: Vec<&TuneCandidateResult> = if candidates.iter().any(|c| !c.cache_influenced) {
        candidates.iter().filter(|c| !c.cache_influenced).collect()
    } else if candidates
        .iter()
        .any(|c| c.prefer_direct_io && c.direct_io_active)
    {
        candidates
            .iter()
            .filter(|c| c.prefer_direct_io && c.direct_io_active)
            .collect()
    } else {
        candidates.iter().collect()
    };

    let score = |x: &TuneCandidateResult| -> f64 {
        let mut s = x.measured_mib_per_s;
        if x.prefer_direct_io && x.direct_io_active {
            s *= 1.05;
        }
        if storage == StorageStack::LinuxDmCrypt && x.io_threads == 1 {
            s *= 1.03;
        }
        s
    };

    let max_score = eligible.iter().map(|c| score(c)).reduce(f64::max)?;

    // Prefer fewer threads among all candidates within 3% of the peak effective throughput,
    // breaking equal-thread ties by highest score.
    let mut best: Option<(&TuneCandidateResult, f64)> = None;
    for &c in &eligible {
        let s = score(c);
        if s * 1.03 < max_score {
            continue;
        }
        match best {
            None => best = Some((c, s)),
            Some((cur, cur_s)) => {
                if c.io_threads < cur.io_threads || (c.io_threads == cur.io_threads && s > cur_s) {
                    best = Some((c, s));
                }
            }
        }
    }
    best.map(|(c, _)| c)
}

impl TunedProfile {
    /// Persists the tuned profile JSON atomically to `<dir>/<fingerprint>.json`.
    pub fn save(&self, dir: &Path) -> Result<PathBuf> {
        use std::io::Write as _;
        use std::sync::atomic::{AtomicU64, Ordering};
        static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

        fs::create_dir_all(dir)
            .with_context(|| format!("create tuning directory {}", dir.display()))?;
        let path = dir.join(format!("{}.json", self.fingerprint));
        let json = serde_json::to_string_pretty(self)?;
        let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
        let tmp_path = dir.join(format!(
            ".{}.{}.{}.json.tmp",
            self.fingerprint,
            std::process::id(),
            seq
        ));
        let write_res = (|| -> std::io::Result<()> {
            let mut f = File::create(&tmp_path)?;
            f.write_all(json.as_bytes())?;
            f.sync_all()?;
            Ok(())
        })();
        if let Err(err) = write_res {
            let _ = fs::remove_file(&tmp_path);
            return Err(err).with_context(|| format!("write tuned profile {}", tmp_path.display()));
        }
        fs::rename(&tmp_path, &path).map_err(|err| {
            let _ = fs::remove_file(&tmp_path);
            anyhow::Error::new(err).context(format!(
                "atomically publish tuned profile {}",
                path.display()
            ))
        })?;
        Ok(path)
    }

    /// Loads a persisted tuned profile for `fingerprint` if it exists and matches
    /// [`TUNING_SCHEMA_VERSION`]. Returns `Ok(None)` if absent or stale schema.
    pub fn load(dir: &Path, fingerprint: &str) -> Result<Option<Self>> {
        let path = dir.join(format!("{fingerprint}.json"));
        if !path.is_file() {
            return Ok(None);
        }
        let raw = fs::read_to_string(&path)
            .with_context(|| format!("read tuned profile {}", path.display()))?;
        let parsed: Self = serde_json::from_str(&raw)
            .with_context(|| format!("parse tuned profile {}", path.display()))?;
        if parsed.schema_version != TUNING_SCHEMA_VERSION {
            return Ok(None);
        }
        Ok(Some(parsed))
    }

    /// Formats a human-readable table summarizing the sweep and winning configuration.
    pub fn format_report(&self, saved_path: Option<&Path>) -> String {
        let mut out = String::new();
        out.push_str(&format!(
            "Hardware profile: {} (fingerprint: {})\n",
            self.hardware_label, self.fingerprint
        ));
        out.push_str(&format!(
            "{:<3} {:<10} {:>10} {:<10} {:>11} {:>9}\n",
            "", "DIRECT_IO", "IO_THREADS", "O_DIRECT", "MIB/S", "ELAPSED"
        ));
        for c in &self.candidates {
            let is_win = c.prefer_direct_io == self.best_prefer_direct_io
                && c.io_threads == self.best_io_threads;
            let mark = if is_win { "★" } else { " " };
            let mode_label = match (c.direct_io_active, c.cache_influenced) {
                (true, false) => "active",
                (true, true) => "active*",
                (false, false) => "buffered",
                (false, true) => "buffered*",
            };
            out.push_str(&format!(
                "{:<3} {:<10} {:>10} {:<10} {:>11.1} {:>7} ms\n",
                mark,
                if c.prefer_direct_io { "yes" } else { "no" },
                c.io_threads,
                mode_label,
                c.measured_mib_per_s,
                c.elapsed_ms
            ));
        }
        if self.candidates.iter().any(|c| c.cache_influenced) {
            out.push_str("(* page-cache eviction unavailable; timing may be cache-influenced)\n");
        }
        out.push_str(&format!(
            "\nSelected: n_batch={}, io_threads={}, prefer_direct_io={} ({:.1} MiB/s)\n",
            self.best_n_batch,
            self.best_io_threads,
            self.best_prefer_direct_io,
            self.measured_mib_per_s
        ));
        if let Some(p) = saved_path {
            out.push_str(&format!("Saved tuned profile: {}\n", p.display()));
        }
        out
    }
}

/// Runs a measured, quality-preserving storage/I/O scheduling sweep on `probe_file`.
pub fn run_storage_sweep(probe_file: &Path, profile: &HardwareProfile) -> Result<TunedProfile> {
    if !probe_file.is_file() {
        bail!("probe file does not exist: {}", probe_file.display());
    }
    let max_threads = std::thread::available_parallelism()
        .map(|n| n.get().clamp(1, 4))
        .unwrap_or(1);
    let mut thread_counts = vec![1usize];
    if max_threads >= 2 {
        thread_counts.push(2);
    }
    if max_threads >= 4 && profile.storage != StorageStack::LinuxDmCrypt {
        thread_counts.push(4);
    }

    let mut candidates = Vec::new();
    for prefer_direct in [true, false] {
        for &threads in &thread_counts {
            // Drop page-cache pages for the probe file before each candidate so buffered reads
            // measure cold storage throughput rather than warm RAM cache hits.
            let evicted = evict_page_cache(probe_file);
            let t0 = Instant::now();
            let (mib_s, direct_ok) = if threads == 1 {
                probe_storage_mib_per_s(probe_file, prefer_direct)?
            } else {
                probe_parallel_mib_per_s(probe_file, prefer_direct, threads)?
            };
            let elapsed_ms = t0.elapsed().as_millis() as u64;
            let cache_influenced = is_cache_influenced_measurement(direct_ok, evicted);
            candidates.push(TuneCandidateResult {
                prefer_direct_io: prefer_direct,
                io_threads: threads,
                direct_io_active: direct_ok,
                measured_mib_per_s: mib_s,
                elapsed_ms,
                cache_influenced,
            });
        }
    }

    let winner = select_best_candidate(&candidates, profile.storage)
        .context("storage sweep produced no candidates")?;
    if !winner.measured_mib_per_s.is_finite() || winner.measured_mib_per_s <= 0.0 {
        bail!(
            "storage sweep produced no positive throughput measurement for {} (probe file may be too small)",
            probe_file.display()
        );
    }

    Ok(TunedProfile {
        schema_version: TUNING_SCHEMA_VERSION,
        fingerprint: hardware_fingerprint(profile),
        hardware_label: profile.label(),
        best_n_batch: profile.recommended_n_batch,
        best_io_threads: winner.io_threads,
        best_prefer_direct_io: winner.prefer_direct_io,
        measured_mib_per_s: winner.measured_mib_per_s,
        candidates,
    })
}

fn is_cache_influenced_measurement(direct_io_active: bool, evicted: bool) -> bool {
    #[cfg(target_os = "linux")]
    {
        !direct_io_active && !evicted
    }
    #[cfg(target_os = "windows")]
    {
        let _ = evicted;
        !direct_io_active
    }
    #[cfg(not(any(target_os = "linux", target_os = "windows")))]
    {
        // On macOS/BSD, F_NOCACHE does not purge already-cached UBC pages and there is no
        // portable POSIX_FADV_DONTNEED equivalent for newly written probe files.
        let _ = (direct_io_active, evicted);
        true
    }
}

fn evict_page_cache(path: &Path) -> bool {
    #[cfg(target_os = "linux")]
    {
        use std::os::unix::io::AsRawFd;
        if let Ok(f) = File::open(path) {
            // SAFETY: `f.as_raw_fd()` is a valid open file descriptor; `offset=0, len=0` advises
            // the kernel to drop cached pages for the whole file and has no memory-safety impact.
            let rc = unsafe { libc::posix_fadvise(f.as_raw_fd(), 0, 0, libc::POSIX_FADV_DONTNEED) };
            return rc == 0;
        }
        false
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = path;
        false
    }
}

/// Runs a sweep using a temporary probe file inside `dir` (cleaned up automatically).
pub fn run_dir_storage_sweep(dir: &Path, profile: &HardwareProfile) -> Result<TunedProfile> {
    use std::sync::atomic::{AtomicU64, Ordering};
    static TUNE_PROBE_SEQ: AtomicU64 = AtomicU64::new(0);

    fs::create_dir_all(dir).with_context(|| format!("create probe directory {}", dir.display()))?;
    let pid = std::process::id();
    let mut created: Option<(PathBuf, File)> = None;
    for _ in 0..32 {
        let seq = TUNE_PROBE_SEQ.fetch_add(1, Ordering::Relaxed);
        let candidate = dir.join(format!(".layerstream-tune-probe-{pid}-{seq}.tmp"));
        match fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&candidate)
        {
            Ok(f) => {
                created = Some((candidate, f));
                break;
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => {
                return Err(e)
                    .with_context(|| format!("create tune probe file {}", candidate.display()));
            }
        }
    }
    struct ProbeFileGuard(PathBuf);
    impl Drop for ProbeFileGuard {
        fn drop(&mut self) {
            let _ = fs::remove_file(&self.0);
        }
    }

    let (probe_path, mut f) =
        created.ok_or_else(|| anyhow::anyhow!("failed to allocate unique tune probe file"))?;
    let _cleanup_guard = ProbeFileGuard(probe_path.clone());
    {
        let chunk = vec![0xA5u8; 1024 * 1024];
        for _ in 0..DEFAULT_PROBE_MIB {
            f.write_all(&chunk)?;
        }
        f.sync_all()?;
    }
    drop(f);
    run_storage_sweep(&probe_path, profile)
}

fn plan_parallel_probe_slices(total_probe_bytes: u64, threads: usize) -> (usize, usize) {
    let workers = threads.max(1);
    let chunk_bytes = align_down(total_probe_bytes / workers as u64, DIRECT_IO_ALIGN);
    if chunk_bytes < DIRECT_IO_ALIGN {
        (1, align_down(total_probe_bytes, DIRECT_IO_ALIGN) as usize)
    } else {
        (workers, chunk_bytes as usize)
    }
}

fn probe_parallel_mib_per_s(
    path: &Path,
    prefer_direct: bool,
    threads: usize,
) -> Result<(f64, bool)> {
    const MAX_TOTAL_PROBE_BYTES: u64 = 16 * 1024 * 1024;
    let file_len = fs::metadata(path)?.len();
    if file_len < 4096 {
        return Ok((0.0, false));
    }
    let total_probe_bytes = file_len.min(MAX_TOTAL_PROBE_BYTES);
    let (effective_workers, slice_bytes) = plan_parallel_probe_slices(total_probe_bytes, threads);
    let t0 = Instant::now();
    let results: Result<Vec<(f64, bool)>> = std::thread::scope(|s| {
        let mut handles = Vec::with_capacity(effective_workers);
        for worker_idx in 0..effective_workers {
            let offset = worker_idx as u64 * slice_bytes as u64;
            handles.push(s.spawn(move || {
                probe_storage_range_mib_per_s(path, prefer_direct, offset, slice_bytes)
            }));
        }
        let mut out = Vec::with_capacity(effective_workers);
        for h in handles {
            let r = h
                .join()
                .map_err(|_| anyhow::anyhow!("storage probe worker thread panicked"))??;
            out.push(r);
        }
        Ok(out)
    });
    let per_thread = results?;
    let active_workers = per_thread.iter().filter(|&&(mib, _)| mib > 0.0).count();
    if active_workers == 0 {
        return Ok((0.0, false));
    }
    let wall_s = t0.elapsed().as_secs_f64().max(1e-6);
    let read_mib = (slice_bytes as f64 * active_workers as f64) / (1024.0 * 1024.0);
    let aggregate_mib_s = read_mib / wall_s;
    let all_direct = per_thread.iter().all(|&(_, d)| d);
    Ok((aggregate_mib_s, all_direct))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::{MemoryTier, MemoryTopology, ProfileOverride};

    fn sample_profile(storage: StorageStack) -> HardwareProfile {
        HardwareProfile {
            memory_tier: MemoryTier::Edge,
            total_ram_bytes: 8 * 1024 * 1024 * 1024,
            topology: MemoryTopology::Unified,
            storage,
            backend: "cuda".to_string(),
            recommended_n_batch: 256,
            recommended_io_threads: 1,
            recommended_cpu_embeddings: false,
            recommended_stream_head: true,
        }
    }

    #[test]
    fn fingerprint_and_candidate_selection_apply_edge_tiebreakers() {
        let p = sample_profile(StorageStack::LinuxDmCrypt);
        let fp = hardware_fingerprint(&p);
        assert!(fp.contains("edge-unified-cuda-dmcrypt-8g-"));

        let candidates = vec![
            TuneCandidateResult {
                prefer_direct_io: true,
                io_threads: 1,
                direct_io_active: true,
                measured_mib_per_s: 2400.0,
                elapsed_ms: 14,
                cache_influenced: false,
            },
            TuneCandidateResult {
                prefer_direct_io: false,
                io_threads: 2,
                direct_io_active: false,
                measured_mib_per_s: 2450.0,
                elapsed_ms: 13,
                cache_influenced: false,
            },
        ];
        // Direct I/O + 1 thread on dm-crypt wins tiebreak over marginally faster buffered 2-thread
        let best = select_best_candidate(&candidates, StorageStack::LinuxDmCrypt)
            .expect("winner selected");
        assert!(best.prefer_direct_io);
        assert_eq!(best.io_threads, 1);

        // Cache-influenced buffered reads do not override cold direct-I/O measurements (#1631)
        let mixed_cache = vec![
            TuneCandidateResult {
                prefer_direct_io: true,
                io_threads: 1,
                direct_io_active: true,
                measured_mib_per_s: 1500.0,
                elapsed_ms: 20,
                cache_influenced: false,
            },
            TuneCandidateResult {
                prefer_direct_io: false,
                io_threads: 1,
                direct_io_active: false,
                measured_mib_per_s: 18000.0,
                elapsed_ms: 2,
                cache_influenced: true,
            },
        ];
        assert!(
            select_best_candidate(&mixed_cache, StorageStack::LinuxNvme)
                .expect("cold winner")
                .prefer_direct_io
        );

        // When all candidates are cache-influenced, active direct I/O still wins over warm buffered
        let all_cached = vec![
            TuneCandidateResult {
                prefer_direct_io: true,
                io_threads: 2,
                direct_io_active: true,
                measured_mib_per_s: 1800.0,
                elapsed_ms: 15,
                cache_influenced: true,
            },
            TuneCandidateResult {
                prefer_direct_io: false,
                io_threads: 1,
                direct_io_active: false,
                measured_mib_per_s: 20000.0,
                elapsed_ms: 1,
                cache_influenced: true,
            },
        ];
        assert!(
            select_best_candidate(&all_cached, StorageStack::LinuxNvme)
                .expect("direct winner")
                .prefer_direct_io
        );

        // Fallback slice planning aligns down to DIRECT_IO_ALIGN (#1632)
        assert_eq!(plan_parallel_probe_slices(8191, 2), (1, 4096));
        assert_eq!(plan_parallel_probe_slices(8192, 2), (2, 4096));

        // Clearly faster NVMe candidate wins on raw NVMe
        let nvme_candidates = vec![
            TuneCandidateResult {
                prefer_direct_io: true,
                io_threads: 1,
                direct_io_active: true,
                measured_mib_per_s: 1500.0,
                elapsed_ms: 20,
                cache_influenced: false,
            },
            TuneCandidateResult {
                prefer_direct_io: true,
                io_threads: 4,
                direct_io_active: true,
                measured_mib_per_s: 3200.0,
                elapsed_ms: 10,
                cache_influenced: false,
            },
        ];
        let best_nvme =
            select_best_candidate(&nvme_candidates, StorageStack::LinuxNvme).expect("nvme winner");
        assert_eq!(best_nvme.io_threads, 4);

        // Within 3% on NVMe favors fewer threads (1 thread at 100 vs 2 threads at 101).
        let tie_nvme = vec![
            TuneCandidateResult {
                prefer_direct_io: true,
                io_threads: 1,
                direct_io_active: true,
                measured_mib_per_s: 100.0,
                elapsed_ms: 10,
                cache_influenced: false,
            },
            TuneCandidateResult {
                prefer_direct_io: true,
                io_threads: 2,
                direct_io_active: true,
                measured_mib_per_s: 101.0,
                elapsed_ms: 10,
                cache_influenced: false,
            },
        ];
        assert_eq!(
            select_best_candidate(&tie_nvme, StorageStack::LinuxNvme)
                .expect("tie winner")
                .io_threads,
            1
        );
        assert!(select_best_candidate(&[], StorageStack::LinuxNvme).is_none());
    }

    #[test]
    fn tuned_profile_save_load_report_and_dir_sweep_work() {
        let dir = std::env::temp_dir().join(format!("ls-tune-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("mkdir");

        // Missing file errors cleanly
        let prof = HardwareProfile::detect(&dir, false, false, ProfileOverride::Auto);
        assert!(run_storage_sweep(&dir.join("missing.gguf"), &prof).is_err());

        // Real probe file sweep (4 MiB for fast unit test)
        let probe = dir.join("small.gguf");
        fs::write(&probe, vec![0x5Au8; 4 * 1024 * 1024]).expect("write 4 MiB probe");
        let tuned = run_storage_sweep(&probe, &prof).expect("run sweep");
        assert_eq!(tuned.schema_version, TUNING_SCHEMA_VERSION);
        assert!(!tuned.candidates.is_empty());
        assert!(tuned.measured_mib_per_s > 0.0);

        let saved = tuned.save(&dir).expect("save tuned profile");
        let loaded = TunedProfile::load(&dir, &tuned.fingerprint)
            .expect("load tuned profile")
            .expect("present");
        assert_eq!(loaded.fingerprint, tuned.fingerprint);
        assert_eq!(loaded.best_io_threads, tuned.best_io_threads);

        let report = tuned.format_report(Some(&saved));
        assert!(report.contains("Hardware profile:"));
        assert!(report.contains("Selected: n_batch="));
        assert!(report.contains("Saved tuned profile:"));
        assert!(!tuned.format_report(None).contains("Saved tuned profile:"));

        // Temporary-file directory sweep cleans up after itself (check real seq-suffixed prefix).
        let dir_tuned = run_dir_storage_sweep(&dir, &prof).expect("dir storage sweep");
        assert!(dir_tuned.measured_mib_per_s > 0.0);
        let probe_prefix = format!(".layerstream-tune-probe-{}-", std::process::id());
        let leftover = fs::read_dir(&dir)
            .expect("read dir")
            .filter_map(std::result::Result::ok)
            .any(|e| {
                e.file_name()
                    .to_str()
                    .is_some_and(|n| n.starts_with(&probe_prefix))
            });
        assert!(
            !leftover,
            "expected all temporary tune probe files to be removed"
        );

        // Undersized (< 4096 bytes) file must not fabricate parallel throughput.
        let tiny = dir.join("tiny.gguf");
        fs::write(&tiny, vec![0x11u8; 1024]).expect("write tiny");
        let (tiny_mib, tiny_direct) =
            probe_parallel_mib_per_s(&tiny, false, 2).expect("tiny probe");
        assert_eq!(tiny_mib, 0.0);
        assert!(!tiny_direct);

        // Absent fingerprint returns Ok(None)
        assert!(
            TunedProfile::load(&dir, "nonexistent-fp")
                .expect("absent ok")
                .is_none()
        );

        // Mismatched schema version returns Ok(None)
        let mut stale = tuned;
        stale.schema_version = 999;
        stale.fingerprint = "stale-schema".to_string();
        stale.save(&dir).expect("save stale");
        assert!(
            TunedProfile::load(&dir, "stale-schema")
                .expect("stale ok")
                .is_none()
        );

        assert!(!default_tuning_dir().as_os_str().is_empty());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn default_tuning_dir_respects_xdg_home_and_temp_fallbacks() {
        let prev_xdg = std::env::var_os("XDG_CONFIG_HOME");
        let prev_home = std::env::var_os("HOME");
        // SAFETY: unit tests in coverage run with `--test-threads 1`.
        unsafe {
            std::env::set_var("XDG_CONFIG_HOME", "/tmp/ls-xdg-test");
        }
        assert_eq!(
            default_tuning_dir(),
            PathBuf::from("/tmp/ls-xdg-test/layerstream/tuning")
        );
        // SAFETY: unit tests in coverage run with `--test-threads 1`.
        unsafe { std::env::remove_var("XDG_CONFIG_HOME") };
        // SAFETY: unit tests in coverage run with `--test-threads 1`.
        unsafe { std::env::set_var("HOME", "/tmp/ls-home-test") };
        assert_eq!(
            default_tuning_dir(),
            PathBuf::from("/tmp/ls-home-test/.config/layerstream/tuning")
        );
        // SAFETY: unit tests in coverage run with `--test-threads 1`.
        unsafe {
            std::env::remove_var("HOME");
        }
        assert!(default_tuning_dir().ends_with(Path::new("layerstream").join("tuning")));
        if let Some(v) = prev_xdg {
            // SAFETY: restore original environment variables.
            unsafe { std::env::set_var("XDG_CONFIG_HOME", v) };
        }
        if let Some(v) = prev_home {
            // SAFETY: restore original environment variables.
            unsafe { std::env::set_var("HOME", v) };
        }
    }
}
