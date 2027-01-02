//! Safe GGUF cache inventory and containment-checked deletion inside `cache_dir`.

use std::collections::HashSet;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

use anyhow::{Context, Result, bail};

use super::args::{CacheDeleteResponse, CacheEntry, CacheListResponse};

const BYTES_PER_GIB: f64 = 1024.0 * 1024.0 * 1024.0;

/// Joins normal UTF-8 path components with `/` without mutating literal characters (such as
/// backslashes or leading spaces on Unix). Returns `None` for non-UTF-8 or non-relative paths.
fn encode_relative_cache_path(rel: &Path) -> Option<String> {
    let mut parts = Vec::new();
    for comp in rel.components() {
        match comp {
            Component::Normal(seg) => {
                let s = seg.to_str()?;
                if s.is_empty() || s.contains('/') {
                    return None;
                }
                parts.push(s);
            }
            _ => return None,
        }
    }
    (!parts.is_empty()).then(|| parts.join("/"))
}

/// Decodes an exact `/`-separated relative path identifier returned by `cache_list` without
/// trimming whitespace or rewriting literal filename characters.
fn decode_relative_cache_path(raw: &str) -> Result<PathBuf> {
    if raw.is_empty() {
        bail!("relative_path must not be empty");
    }
    if raw.contains('\0') {
        bail!("relative_path must not contain NUL bytes");
    }
    if raw.starts_with('/') {
        bail!("relative_path must be relative to cache_dir");
    }
    let mut out = PathBuf::new();
    for seg in raw.split('/') {
        if seg.is_empty() || seg == "." || seg == ".." {
            bail!("relative_path must not contain empty or traversal segments: '{raw}'");
        }
        #[cfg(windows)]
        if seg.contains('\\') || seg.contains(':') {
            bail!("relative_path must not contain Windows separator or drive prefix: '{raw}'");
        }
        let seg_path = Path::new(seg);
        let mut comps = seg_path.components();
        match (comps.next(), comps.next()) {
            (Some(Component::Normal(_)), None) => out.push(seg),
            _ => bail!("relative_path contains invalid path component: '{raw}'"),
        }
    }
    Ok(out)
}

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
        let Some(rel) = path
            .strip_prefix(root)
            .ok()
            .and_then(encode_relative_cache_path)
        else {
            continue;
        };
        let Some(filename) = path
            .file_name()
            .and_then(|s| s.to_str())
            .map(str::to_string)
        else {
            continue;
        };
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

/// Validates and resolves a single `.gguf` file strictly inside `cache_dir`, refusing path
/// traversal, symlinks, non-regular files, and non-GGUF extensions.
pub fn resolve_cached_gguf(
    cache_dir: &Path,
    relative_path: &str,
) -> Result<(PathBuf, PathBuf, u64)> {
    let rel = decode_relative_cache_path(relative_path)?;
    let is_gguf = rel
        .extension()
        .and_then(|s| s.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("gguf"));
    if !is_gguf {
        bail!("expected a .gguf file inside cache_dir (got '{relative_path}')");
    }

    let canon_root = fs::canonicalize(cache_dir)
        .with_context(|| format!("cache_dir does not exist: {}", cache_dir.display()))?;
    let candidate = cache_dir.join(&rel);
    let symlink_meta = fs::symlink_metadata(&candidate)
        .with_context(|| format!("cached file not found: '{relative_path}'"))?;
    if symlink_meta.file_type().is_symlink() || !symlink_meta.is_file() {
        bail!("refusing non-regular file or symlink: '{relative_path}'");
    }
    let canon_target = fs::canonicalize(&candidate)
        .with_context(|| format!("canonicalize cached file '{relative_path}'"))?;
    if !canon_target.starts_with(&canon_root) || canon_target == canon_root {
        bail!("target path escapes cache_dir: '{relative_path}'");
    }

    Ok((canon_root, canon_target, symlink_meta.len()))
}

/// Safely deletes a single `.gguf` file (plus its `.commit` sidecar if present) strictly inside
/// `cache_dir`, refusing path traversal, symlinks, non-GGUF files, or actively registered models.
pub fn delete_cached_model(
    cache_dir: &Path,
    relative_path: &str,
    active_model_paths: &[PathBuf],
) -> Result<CacheDeleteResponse> {
    let (canon_root, canon_target, freed_bytes) = resolve_cached_gguf(cache_dir, relative_path)?;

    let active_set: HashSet<PathBuf> = active_model_paths
        .iter()
        .map(|p| fs::canonicalize(p).unwrap_or_else(|_| p.clone()))
        .collect();
    if active_set.contains(&canon_target) {
        bail!("cannot delete '{relative_path}': file is currently registered in active models");
    }

    fs::remove_file(&canon_target)
        .with_context(|| format!("failed to remove cached GGUF '{relative_path}'"))?;

    // Remove matching `.commit` sidecar if present and prune empty parent repo dir.
    // Append `.commit` to the exact filename so uppercase `.GGUF.commit` sidecars match.
    let mut sidecar_os = canon_target.as_os_str().to_os_string();
    sidecar_os.push(".commit");
    let sidecar = PathBuf::from(sidecar_os);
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
        deleted: relative_path.to_string(),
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

        // Uppercase `.GGUF` files remove their matching `.GGUF.commit` sidecar.
        let upper_file = repo_dir.join("UPPER.GGUF");
        let upper_commit = repo_dir.join("UPPER.GGUF.commit");
        fs::write(&upper_file, vec![3u8; 4096]).expect("write upper gguf");
        fs::write(&upper_commit, "deadbeef\n").expect("write upper commit");
        delete_cached_model(
            dir.path(),
            "org--demo@main/UPPER.GGUF",
            std::slice::from_ref(&active_file),
        )
        .expect("delete uppercase gguf");
        assert!(!upper_file.exists());
        assert!(!upper_commit.exists());
    }

    #[cfg(unix)]
    #[test]
    fn cache_identifiers_preserve_literal_backslashes_and_leading_spaces() {
        let dir = tempfile::tempdir().expect("tempdir");
        let nested_dir = dir.path().join("repo");
        fs::create_dir_all(&nested_dir).expect("mkdir nested");
        let nested_file = nested_dir.join("stale.gguf");
        let backslash_file = dir.path().join(r"repo\stale.gguf");
        let spaced_dir = dir.path().join(" leading");
        fs::create_dir_all(&spaced_dir).expect("mkdir spaced");
        let spaced_file = spaced_dir.join("item.gguf");

        fs::write(&nested_file, vec![0u8; 64]).expect("write nested");
        fs::write(&backslash_file, vec![1u8; 128]).expect("write backslash");
        fs::write(&spaced_file, vec![2u8; 256]).expect("write spaced");

        let listed = list_cached_models(dir.path(), &[]).expect("list");
        let rels: HashSet<&str> = listed
            .entries
            .iter()
            .map(|e| e.relative_path.as_str())
            .collect();
        assert!(rels.contains("repo/stale.gguf"), "{rels:?}");
        assert!(rels.contains(r"repo\stale.gguf"), "{rels:?}");
        assert!(rels.contains(" leading/item.gguf"), "{rels:?}");

        delete_cached_model(dir.path(), r"repo\stale.gguf", &[]).expect("delete literal backslash");
        assert!(!backslash_file.exists());
        assert!(nested_file.exists(), "nested file must remain untouched");

        delete_cached_model(dir.path(), " leading/item.gguf", &[]).expect("delete leading space");
        assert!(!spaced_file.exists());
    }
}
