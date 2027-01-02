//! Multi-model GGUF registry (reads only GGUF headers at startup -> 0 MB VRAM).

use std::borrow::Cow;
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use anyhow::{Context, Result, bail};
use layerstream_core::{GgufIndex, ModelMeta, check_gguf_draft_compatible};

#[derive(Debug, Clone)]
pub struct ModelEntry {
    pub id: String,
    pub path: PathBuf,
    pub draft_path: Option<PathBuf>,
    pub meta: ModelMeta,
}

#[derive(Debug, Clone, Default)]
pub struct ModelRegistry {
    models: BTreeMap<String, ModelEntry>,
}

/// Resolves `path` to an absolute path while preserving its symlink filename (needed for HF snapshot shards).
fn open_model_index(path: &Path, label: &str) -> Result<(PathBuf, GgufIndex)> {
    let preserved = resolve_preserving_symlink(path, label)?;
    let target = std::fs::canonicalize(path)
        .with_context(|| format!("resolve {label} {}", path.display()))?;
    match GgufIndex::open(&preserved) {
        Ok(idx) => {
            if target != preserved
                && idx.shards.len() == 1
                && let Ok(target_idx) = GgufIndex::open(&target)
                && target_idx.shards.len() > 1
            {
                Ok((target, target_idx))
            } else {
                Ok((preserved, idx))
            }
        }
        Err(preserved_err) => {
            if target != preserved
                && let Ok(target_idx) = GgufIndex::open(&target)
            {
                Ok((target, target_idx))
            } else {
                Err(preserved_err.into())
            }
        }
    }
}

fn resolve_preserving_symlink(path: &Path, label: &str) -> Result<PathBuf> {
    let target = std::fs::canonicalize(path)
        .with_context(|| format!("resolve {label} {}", path.display()))?;
    let Some(file_name) = path.file_name() else {
        return Ok(target);
    };
    let parent = match path.parent() {
        Some(p) if !p.as_os_str().is_empty() => Cow::Borrowed(p),
        _ => Cow::Owned(
            std::env::current_dir()
                .with_context(|| format!("resolve current dir for {}", path.display()))?,
        ),
    };
    let abs_parent = std::fs::canonicalize(parent.as_ref())
        .with_context(|| format!("resolve {label} parent {}", parent.display()))?;
    Ok(abs_parent.join(file_name))
}

impl ModelRegistry {
    pub fn from_sources(
        explicit_models: &[String],
        models_dir: Option<&Path>,
        default_draft: Option<PathBuf>,
    ) -> Result<Self> {
        let mut registry = Self::default();

        for spec in explicit_models {
            let (explicit_id, raw_path) = match spec.split_once('=') {
                Some((alias, path)) if !alias.is_empty() && !path.is_empty() => {
                    (Some(alias.trim().to_string()), PathBuf::from(path.trim()))
                }
                _ => (None, PathBuf::from(spec.trim())),
            };
            registry.register_file(&raw_path, explicit_id, default_draft.clone())?;
        }

        if let Some(dir) = models_dir {
            if !dir.is_dir() {
                bail!(
                    "--models-dir does not exist or is not a directory: {}",
                    dir.display()
                );
            }
            let mut entries: Vec<PathBuf> = std::fs::read_dir(dir)
                .with_context(|| format!("read models dir {}", dir.display()))?
                .filter_map(|e| e.ok().map(|e| e.path()))
                .filter(|p| {
                    p.is_file()
                        && p.extension().and_then(|e| e.to_str()) == Some("gguf")
                        && !is_secondary_shard(p)
                })
                .collect();
            entries.sort();
            for path in entries {
                if let Err(err) = registry.register_file(&path, None, default_draft.clone()) {
                    tracing::warn!("skipping {}: {err:#}", path.display());
                }
            }
        }

        Ok(registry)
    }

    /// Opens and validates a GGUF file (rejecting secondary shards `*-00002-of-0000N.gguf`)
    /// into a ready-to-insert [`ModelEntry`] without holding any registry lock.
    pub fn prepare_file_entry(
        path: &Path,
        explicit_id: Option<String>,
        draft_path: Option<PathBuf>,
    ) -> Result<ModelEntry> {
        if is_secondary_shard(path) {
            bail!(
                "cannot register secondary GGUF shard '{}'; register shard 00001 instead",
                path.display()
            );
        }
        let id_source = resolve_preserving_symlink(path, "model path")?;
        let (canonical, index) = open_model_index(path, "model path")?;
        let canonical_draft = match draft_path {
            Some(dp) => {
                let (cdp, _) = open_model_index(&dp, "draft model path")?;
                // Fail closed at startup (0 MB VRAM) if the draft model's tokenizer vocabulary
                // does not match the target model (allowing <=256 padded trailing entries).
                check_gguf_draft_compatible(&canonical, &cdp).with_context(|| {
                    format!(
                        "incompatible --draft-model {} for target {}",
                        cdp.display(),
                        canonical.display()
                    )
                })?;
                Some(cdp)
            }
            None => None,
        };
        let id = explicit_id.unwrap_or_else(|| derive_model_id(&id_source));
        Ok(ModelEntry {
            id,
            path: canonical,
            draft_path: canonical_draft,
            meta: index.meta,
        })
    }

    pub fn register_file(
        &mut self,
        path: &Path,
        explicit_id: Option<String>,
        draft_path: Option<PathBuf>,
    ) -> Result<()> {
        let is_explicit = explicit_id.is_some();
        let entry = Self::prepare_file_entry(path, explicit_id, draft_path)?;
        if !is_explicit && self.models.contains_key(&entry.id) {
            tracing::warn!(
                model_id = %entry.id,
                skipped_path = %entry.path.display(),
                "directory discovery skipped model ID already registered explicitly"
            );
            return Ok(());
        }
        self.models.insert(entry.id.clone(), entry);
        Ok(())
    }

    pub fn register_entry(&mut self, entry: ModelEntry) {
        self.models.insert(entry.id.clone(), entry);
    }

    pub fn set_draft_path(&mut self, id: &str, draft_path: PathBuf) {
        if let Some(entry) = self.models.get_mut(id) {
            entry.draft_path = Some(draft_path);
        }
    }

    pub fn get(&self, id: &str) -> Option<&ModelEntry> {
        self.models.get(id)
    }

    pub fn first(&self) -> Option<&ModelEntry> {
        self.models.values().next()
    }

    pub fn list(&self) -> Vec<&ModelEntry> {
        self.models.values().collect()
    }

    pub fn len(&self) -> usize {
        self.models.len()
    }

    pub fn is_empty(&self) -> bool {
        self.models.is_empty()
    }
}

fn derive_model_id(path: &Path) -> String {
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("layerstream-model");
    // Strip `-00001-of-0000N` suffix from multi-part GGUF stems.
    if let Some((prefix_and_idx, total_str)) = stem.rsplit_once("-of-")
        && total_str.len() == 5
        && total_str.parse::<u32>().is_ok()
        && let Some((prefix, idx_str)) = prefix_and_idx.rsplit_once('-')
        && idx_str.len() == 5
        && idx_str.parse::<u32>().is_ok()
    {
        return prefix.to_string();
    }
    stem.to_string()
}

pub fn is_secondary_shard(path: &Path) -> bool {
    let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
        return false;
    };
    if let Some((prefix_and_idx, total_str)) = stem.rsplit_once("-of-")
        && total_str.len() == 5
        && total_str.parse::<u32>().is_ok()
        && let Some((_, idx_str)) = prefix_and_idx.rsplit_once('-')
        && idx_str.len() == 5
        && let Ok(idx) = idx_str.parse::<u32>()
    {
        return idx > 1;
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn registry_error_paths_and_shard_helpers() {
        let mut reg = ModelRegistry::default();
        assert!(
            reg.register_file(
                Path::new("/nonexistent/layerstream_missing.gguf"),
                None,
                None
            )
            .is_err()
        );
        let dir = std::env::temp_dir().join(format!("layerstream_reg_test_{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let fake_gguf = dir.join("tiny.gguf");
        std::fs::write(
            &fake_gguf,
            b"GGUF\x03\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00",
        )
        .unwrap();
        assert!(
            reg.register_file(
                &fake_gguf,
                None,
                Some(PathBuf::from("/nonexistent/missing_draft.gguf"))
            )
            .is_err()
        );
        reg.register_file(&fake_gguf, Some("tiny".to_string()), None)
            .unwrap();
        // Directory discovery (explicit_id = None) skips an already-registered ID cleanly.
        reg.register_file(&fake_gguf, None, None).unwrap();
        assert_eq!(reg.len(), 1);
        assert!(!is_secondary_shard(Path::new("/")));
        assert!(!is_secondary_shard(Path::new("m-00001-of-00002.gguf")));
        assert!(is_secondary_shard(Path::new("m-00002-of-00002.gguf")));
        assert_eq!(derive_model_id(Path::new("m-00001-of-00002.gguf")), "m");

        #[cfg(unix)]
        {
            let blob = dir.join("sha256_blob_deadbeef");
            std::fs::copy(&fake_gguf, &blob).unwrap();
            let shard_link = dir.join("sharded-00001-of-00001.gguf");
            std::os::unix::fs::symlink(&blob, &shard_link).unwrap();
            reg.register_file(&shard_link, Some("sharded".to_string()), None)
                .unwrap();
            let entry = reg.get("sharded").unwrap();
            assert_eq!(
                entry.path.file_name().and_then(|n| n.to_str()),
                Some("sharded-00001-of-00001.gguf")
            );

            // Split model whose primary shard is symlinked and shard 2 sits only beside target.
            let target_dir = dir.join("target-shards");
            std::fs::create_dir_all(&target_dir).unwrap();
            let t1 = target_dir.join("split-00001-of-00002.gguf");
            let t2 = target_dir.join("split-00002-of-00002.gguf");
            std::fs::copy(&fake_gguf, &t1).unwrap();
            std::fs::copy(&fake_gguf, &t2).unwrap();
            let split_link = dir.join("split-00001-of-00002.gguf");
            std::os::unix::fs::symlink(&t1, &split_link).unwrap();
            reg.register_file(&split_link, Some("split-target".to_string()), None)
                .unwrap();
            let split_entry = reg.get("split-target").unwrap();
            assert_eq!(split_entry.path, std::fs::canonicalize(&t1).unwrap());

            // Non-shard alias symlink to split model shard 1 must resolve to canonical target
            // so all shards are kept, while directory discovery still derives the alias ID.
            let canonical_t1 = std::fs::canonicalize(&t1).unwrap();
            let alias_link = dir.join("friendly.gguf");
            std::os::unix::fs::symlink(&t1, &alias_link).unwrap();
            let (alias_resolved, alias_idx) = open_model_index(&alias_link, "model path").unwrap();
            assert_eq!(alias_resolved, canonical_t1);
            assert_eq!(alias_idx.shards.len(), 2);
            reg.register_file(&alias_link, None, None).unwrap();
            let alias_entry = reg.get("friendly").unwrap();
            assert_eq!(alias_entry.path, canonical_t1);

            // Split draft model whose primary shard is symlinked and shard 2 sits beside target.
            let draft_link = dir.join("draft-00001-of-00002.gguf");
            std::os::unix::fs::symlink(&t1, &draft_link).unwrap();
            let (draft_resolved, draft_idx) =
                open_model_index(&draft_link, "draft model path").unwrap();
            assert_eq!(draft_resolved, canonical_t1);
            assert_eq!(draft_idx.shards.len(), 2);
            let draft_err = reg
                .register_file(&t1, Some("with-split-draft".to_string()), Some(draft_link))
                .unwrap_err();
            assert!(
                draft_err.to_string().contains(&format!(
                    "incompatible --draft-model {} for target ",
                    canonical_t1.display()
                )),
                "{draft_err:#}"
            );
        }

        let _ = std::fs::remove_dir_all(&dir);
    }
}
