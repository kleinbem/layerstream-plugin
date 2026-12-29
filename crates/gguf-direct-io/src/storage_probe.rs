//! Fast startup sequential `O_DIRECT` storage throughput probes.

use std::fs::{File, OpenOptions};
use std::io::Write;
use std::sync::atomic::{AtomicU64, Ordering};

use crate::gguf_index::{DIRECT_IO_ALIGN, align_down, align_up};
use crate::io_reader::{AlignedBuf, open_direct, pread_exact_or_eof};
use crate::{GgufIoError, Result};

#[cfg(target_os = "linux")]
fn evict_file_cache(file: &File, offset: u64, len: usize) {
    use std::os::unix::io::AsRawFd;
    if let (Ok(off), Ok(n)) = (libc::off_t::try_from(offset), libc::off_t::try_from(len)) {
        // SAFETY: `file.as_raw_fd()` is an open file descriptor owned by `file` and `off`/`n` fit in `off_t`.
        unsafe {
            let _ = libc::posix_fadvise(file.as_raw_fd(), off, n, libc::POSIX_FADV_DONTNEED);
        }
    }
}

#[cfg(not(target_os = "linux"))]
fn evict_file_cache(_file: &File, _offset: u64, _len: usize) {}

/// Measures sequential read throughput `(mib_per_s, direct_io_active)` on `path` by reading
/// up to 16 MiB (4K-aligned) from offset 0. Intended for fast (~10-50 ms) startup preflight diagnostics.
pub fn probe_storage_mib_per_s(
    path: &std::path::Path,
    prefer_direct_io: bool,
) -> Result<(f64, bool)> {
    probe_storage_range_mib_per_s(path, prefer_direct_io, 0, 16 * 1024 * 1024)
}

/// Measures sequential read throughput `(mib_per_s, direct_io_active)` on `path` across the
/// 4K-aligned range starting at `offset` up to `max_bytes`.
pub fn probe_storage_range_mib_per_s(
    path: &std::path::Path,
    prefer_direct_io: bool,
    offset: u64,
    max_bytes: usize,
) -> Result<(f64, bool)> {
    let buffered = File::open(path).map_err(|e| {
        GgufIoError::io(
            format!("failed to open {} for storage probe", path.display()),
            e,
        )
    })?;
    let file_len = buffered.metadata()?.len();
    let aligned_offset = align_down(offset, DIRECT_IO_ALIGN);
    let available = file_len.saturating_sub(aligned_offset);
    if available < 4096 || max_bytes < 4096 {
        return Ok((0.0, false));
    }
    let direct = if prefer_direct_io {
        open_direct(path)
    } else {
        None
    };
    let mut direct_active = direct.is_some();
    let probe_bytes = (available as usize).min(max_bytes);
    // Keep direct reads strictly within `max_bytes` (and `available`) by rounding down to
    // 4K alignment; `available >= 4096` and `max_bytes >= 4096` guarantee `direct_len >= 4096`.
    let direct_len = align_down(probe_bytes as u64, DIRECT_IO_ALIGN) as usize;
    let aligned_len = align_up(probe_bytes as u64, DIRECT_IO_ALIGN) as usize;
    let mut buf = AlignedBuf::new(aligned_len)?;
    let slice = buf.as_mut_slice(aligned_len);
    let mut t0 = std::time::Instant::now();
    let n = if let Some(ref df) = direct {
        match pread_exact_or_eof(df, &mut slice[..direct_len], aligned_offset) {
            Ok(n) => n,
            Err(_) => {
                // Per Linux open(2) O_DIRECT semantics, some filesystems (e.g. FUSE/overlayfs)
                // permit O_DIRECT at open() time but reject direct reads with EINVAL; fall back
                // to cold-cache buffered pread so probing remains portable across filesystems.
                direct_active = false;
                evict_file_cache(&buffered, aligned_offset, probe_bytes);
                t0 = std::time::Instant::now();
                pread_exact_or_eof(&buffered, &mut slice[..probe_bytes], aligned_offset)?
            }
        }
    } else {
        evict_file_cache(&buffered, aligned_offset, probe_bytes);
        t0 = std::time::Instant::now();
        pread_exact_or_eof(&buffered, &mut slice[..probe_bytes], aligned_offset)?
    };
    let elapsed_s = t0.elapsed().as_secs_f64().max(1e-6);
    let mib_per_s = (n as f64 / (1024.0 * 1024.0)) / elapsed_s;
    Ok((mib_per_s, direct_active))
}

fn find_existing_probe_file(dir: &std::path::Path, depth: usize) -> Option<std::path::PathBuf> {
    const MIN_PROBE_BYTES: u64 = 16 * 1024 * 1024;
    let entries = std::fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if let Ok(meta) = entry.metadata() {
            if meta.is_file() && meta.len() >= MIN_PROBE_BYTES {
                return Some(path);
            }
            if meta.is_dir()
                && depth > 0
                && let Some(found) = find_existing_probe_file(&path, depth - 1)
            {
                return Some(found);
            }
        }
    }
    None
}

/// Probes sequential `O_DIRECT` read throughput (MiB/s) on the filesystem backing `dir`.
/// Reuses an existing >=16 MiB file when available, or briefly writes/removes a 16 MiB temp file.
pub fn probe_dir_storage_mib_per_s(dir: &std::path::Path) -> Option<f64> {
    let mut existing_fallback = None;
    if let Some(existing) = find_existing_probe_file(dir, 2)
        && let Ok((mib_s, _)) = probe_storage_mib_per_s(&existing, true)
        && mib_s.is_finite()
        && mib_s > 0.0
    {
        if mib_s >= 10.0 {
            return Some(mib_s);
        }
        existing_fallback = Some(mib_s);
    }

    probe_temp_file_storage_mib_per_s(dir).or(existing_fallback)
}

fn probe_temp_file_storage_mib_per_s(dir: &std::path::Path) -> Option<f64> {
    struct TempCleanup(std::path::PathBuf);
    impl Drop for TempCleanup {
        fn drop(&mut self) {
            let _ = std::fs::remove_file(&self.0);
        }
    }

    static PROBE_SEQ: AtomicU64 = AtomicU64::new(0);
    let pid = std::process::id();
    let mut created: Option<(std::path::PathBuf, File)> = None;
    for _ in 0..32 {
        let seq = PROBE_SEQ.fetch_add(1, Ordering::Relaxed);
        let candidate = dir.join(format!(".layerstream-probe-{pid}-{seq}.tmp"));
        match OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&candidate)
        {
            Ok(f) => {
                created = Some((candidate, f));
                break;
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(_) => return None,
        }
    }
    let (tmp_path, mut f) = created?;
    let _cleanup = TempCleanup(tmp_path.clone());
    let chunk = vec![0xA5u8; 1024 * 1024];
    for _ in 0..16 {
        f.write_all(&chunk).ok()?;
    }
    f.sync_all().ok()?;
    evict_file_cache(&f, 0, 16 * 1024 * 1024);
    drop(f);

    probe_storage_mib_per_s(&tmp_path, true)
        .ok()
        .map(|(mib_s, _)| mib_s)
        .filter(|&bw| bw.is_finite() && bw > 0.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn find_existing_probe_file_discovers_nested_file() {
        let dir = tempfile::tempdir().unwrap();
        let nested_sub = dir.path().join("sub");
        std::fs::create_dir_all(&nested_sub).unwrap();
        let expected = nested_sub.join("big.bin");
        let f = File::create(&expected).unwrap();
        f.set_len(16 * 1024 * 1024).unwrap();
        drop(f);

        assert_eq!(find_existing_probe_file(dir.path(), 2), Some(expected));
        assert_eq!(find_existing_probe_file(dir.path(), 0), None);
    }

    #[test]
    fn probe_storage_range_reads_disjoint_slices_and_handles_small_ranges() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("probe.bin");
        let data = vec![0x5Au8; 64 * 1024];
        std::fs::write(&path, &data).unwrap();

        let (mib0, _) = probe_storage_range_mib_per_s(&path, false, 0, 32 * 1024).unwrap();
        let (mib1, _) = probe_storage_range_mib_per_s(&path, false, 32 * 1024, 32 * 1024).unwrap();
        let (mib_unaligned, _) = probe_storage_range_mib_per_s(&path, true, 0, 4097).unwrap();
        assert!(mib0 > 0.0);
        assert!(mib1 > 0.0);
        assert!(mib_unaligned > 0.0);

        // Past EOF or tiny max_bytes returns (0.0, false) cleanly.
        assert_eq!(
            probe_storage_range_mib_per_s(&path, false, 64 * 1024, 32 * 1024).unwrap(),
            (0.0, false)
        );
        assert_eq!(
            probe_storage_range_mib_per_s(&path, false, 0, 1024).unwrap(),
            (0.0, false)
        );
    }
}
