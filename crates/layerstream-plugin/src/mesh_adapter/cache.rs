//! Safe GGUF cache inventory and containment-checked deletion inside `cache_dir`.

use std::collections::HashSet;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

use anyhow::{Context, Result, bail};

use super::args::{CacheDeleteResponse, CacheEntry, CacheListResponse};

const BYTES_PER_GIB: f64 = 1024.0 * 1024.0 * 1024.0;

fn collect_gguf_entries(
    root: &Path,
    dir: &Path,
    active_paths: &HashSet<PathBuf>,
    out: &mut Vec<CacheEntry>,
) -> Result<()> {
    let entries = match fs::read_dir(dir) {
        Ok(it) => it,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(err) => return Err(err).with_context(|| format!("read cache dir {}", dir.display())),
    };
    for entry in entries {
        let Ok(entry) = entry else { continue };
        let Ok(ft) = entry.file_type() else { continue };
        if ft.is_symlink() {
            continue;
        }
        let path = entry.path();
        if ft.is_dir() {
            collect_gguf_entries(root, &path, active_paths, out)?;
            continue;
        }
        if !ft.is_file() {
            continue;
        }
        let is_gguf = path
            .extension()
            .and_then(|s| s.to_str())
            .is_some_and(|ext| ext.eq_ignore_ascii_case("gguf"));
        if !is_gguf {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        let rel = match path.strip_prefix(root) {
            Ok(r) => r.to_string_lossy().replace('\\', "/"),
            Err(_) => continue,
        };
        let filename = path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_string();
        let size_bytes = meta.len();
        let modified_unix_secs = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs());
        let canon = fs::canonicalize(&path).unwrap_or_else(|_| path.clone());
        let active = active_paths.contains(&canon);
        out.push(CacheEntry {
            relative_path: rel,
            filename,
            size_bytes,
            size_gib: size_bytes as f64 / BYTES_PER_GIB,
            modified_unix_secs,
            active,
        });
    }
    Ok(())
}

/// Scans `cache_dir` recursively for cached `.gguf` files, marking entries backed by an
/// active registered model so operators see which files are in use.
pub fn list_cached_models(
    cache_dir: &Path,
    active_model_paths: &[PathBuf],
) -> Result<CacheListResponse> {
    let active_set: HashSet<PathBuf> = active_model_paths
        .iter()
        .map(|p| fs::canonicalize(p).unwrap_or_else(|_| p.clone()))
        .collect();
    let mut entries = Vec::new();
    collect_gguf_entries(cache_dir, cache_dir, &active_set, &mut entries)?;
    entries.sort_by(|a, b| {
        b.size_bytes
            .cmp(&a.size_bytes)
            .then_with(|| a.relative_path.cmp(&b.relative_path))
    });
    let total_bytes: u64 = entries.iter().map(|e| e.size_bytes).sum();
    Ok(CacheListResponse {
        cache_dir: cache_dir.display().to_string(),
        total_bytes,
        total_gib: total_bytes as f64 / BYTES_PER_GIB,
        entry_count: entries.len(),
        entries,
    })
}

/// Safely deletes a single `.gguf` file (plus its `.commit` sidecar if present) strictly inside
/// `cache_dir`, refusing path traversal, symlinks, non-GGUF files, or actively registered models.
pub fn delete_cached_model(
    cache_dir: &Path,
    relative_path: &str,
    active_model_paths: &[PathBuf],
) -> Result<CacheDeleteResponse> {
    let trimmed = relative_path.trim();
    if trimmed.is_empty() {
        bail!("relative_path must not be empty");
    }
    let rel = Path::new(trimmed);
    if rel.is_absolute() {
        bail!("relative_path must be relative to cache_dir");
    }
    for comp in rel.components() {
        match comp {
            Component::Normal(_) => {}
            Component::CurDir
            | Component::ParentDir
            | Component::RootDir
            | Component::Prefix(_) => {
                bail!("relative_path must not contain traversal or root components: '{trimmed}'");
            }
        }
    }
    let is_gguf = rel
        .extension()
        .and_then(|s| s.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("gguf"));
    if !is_gguf {
        bail!("cache_delete only removes .gguf files (got '{trimmed}')");
    }

    let canon_root = fs::canonicalize(cache_dir)
        .with_context(|| format!("cache_dir does not exist: {}", cache_dir.display()))?;
    let candidate = cache_dir.join(rel);
    let symlink_meta = fs::symlink_metadata(&candidate)
        .with_context(|| format!("cached file not found: '{trimmed}'"))?;
    if symlink_meta.file_type().is_symlink() || !symlink_meta.is_file() {
        bail!("refusing to delete non-regular file or symlink: '{trimmed}'");
    }
    let canon_target = fs::canonicalize(&candidate)
        .with_context(|| format!("canonicalize cached file '{trimmed}'"))?;
    if !canon_target.starts_with(&canon_root) || canon_target == canon_root {
        bail!("target path escapes cache_dir: '{trimmed}'");
    }

    let active_set: HashSet<PathBuf> = active_model_paths
        .iter()
        .map(|p| fs::canonicalize(p).unwrap_or_else(|_| p.clone()))
        .collect();
    if active_set.contains(&canon_target) {
        bail!("cannot delete '{trimmed}': file is currently registered in active models");
    }

    let freed_bytes = symlink_meta.len();
    fs::remove_file(&canon_target)
        .with_context(|| format!("failed to remove cached GGUF '{trimmed}'"))?;

    // Remove matching `.commit` sidecar if present and prune empty parent repo dir.
    let sidecar = canon_target.with_extension("gguf.commit");
    if sidecar.starts_with(&canon_root)
        && fs::symlink_metadata(&sidecar).is_ok_and(|m| m.is_file() && !m.file_type().is_symlink())
    {
        let _ = fs::remove_file(&sidecar);
    }
    if let Some(parent) = canon_target.parent()
        && parent != canon_root
        && parent.starts_with(&canon_root)
    {
        let _ = fs::remove_dir(parent);
    }

    Ok(CacheDeleteResponse {
        deleted: trimmed.to_string(),
        freed_bytes,
        freed_gib: freed_bytes as f64 / BYTES_PER_GIB,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn list_and_delete_cached_models_enforce_containment_and_active_guard() {
        let dir = tempfile::tempdir().expect("tempdir");
        let repo_dir = dir.path().join("org--demo@main");
        fs::create_dir_all(&repo_dir).expect("mkdir");
        let active_file = repo_dir.join("active.gguf");
        let stale_file = repo_dir.join("stale.gguf");
        let stale_commit = repo_dir.join("stale.gguf.commit");
        fs::write(&active_file, vec![0u8; 4096]).expect("write active");
        fs::write(&stale_file, vec![1u8; 8192]).expect("write stale");
        fs::write(&stale_commit, "abc123").expect("write sidecar");

        let listed =
            list_cached_models(dir.path(), std::slice::from_ref(&active_file)).expect("list cache");
        assert_eq!(listed.entry_count, 2);
        assert_eq!(listed.total_bytes, 12_288);
        assert_eq!(listed.entries[0].filename, "stale.gguf");
        assert!(!listed.entries[0].active);
        assert_eq!(listed.entries[1].filename, "active.gguf");
        assert!(listed.entries[1].active);

        // Traversal, absolute path, non-gguf, and active file must all fail closed.
        assert!(delete_cached_model(dir.path(), "../escape.gguf", &[]).is_err());
        assert!(delete_cached_model(dir.path(), "/etc/passwd", &[]).is_err());
        assert!(delete_cached_model(dir.path(), "org--demo@main/stale.gguf.commit", &[]).is_err());
        assert!(
            delete_cached_model(
                dir.path(),
                "org--demo@main/active.gguf",
                std::slice::from_ref(&active_file),
            )
            .is_err()
        );

        let deleted = delete_cached_model(
            dir.path(),
            "org--demo@main/stale.gguf",
            std::slice::from_ref(&active_file),
        )
        .expect("delete stale gguf");
        assert_eq!(deleted.freed_bytes, 8192);
        assert!(!stale_file.exists());
        assert!(!stale_commit.exists());
        assert!(active_file.exists());
    }
}
