//! Bounded scan-resistant S3-FIFO host-RAM cache for hot MoE expert slices.

use quick_cache::{Weighter, unsync::Cache as QuickCache};
use std::time::{Duration, Instant};

const PRESSURE_CHECK_INTERVAL: Duration = Duration::from_secs(5);
const SWAP_GRACE_BYTES: u64 = 64 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub(crate) struct SliceKey {
    pub(crate) shard_idx: usize,
    pub(crate) file_offset: u64,
    pub(crate) len: usize,
}

#[derive(Clone, Copy)]
pub(crate) struct SliceByteWeighter;

impl Weighter<SliceKey, Vec<u8>> for SliceByteWeighter {
    fn weight(&self, _key: &SliceKey, val: &Vec<u8>) -> u64 {
        val.len() as u64
    }
}

/// Bounded scan-resistant S3-FIFO cache of raw immutable GGUF expert slices in host RAM.
///
/// Sparse MoE routing is heavily Zipfian, and on large MoE models (e.g., 30B-A3B) a single
/// token sweep can exceed the RAM cache budget. `quick_cache`'s S3-FIFO policy resists
/// cyclic scan thrashing while enforcing an exact byte-weight budget.
pub(crate) struct ExpertSliceCache {
    explicit_budget: bool,
    budget_bytes: Option<usize>,
    last_pressure_check: Option<Instant>,
    cache: Option<QuickCache<SliceKey, Vec<u8>, SliceByteWeighter>>,
}

impl ExpertSliceCache {
    pub(crate) fn new(explicit_budget_bytes: Option<usize>) -> Self {
        Self {
            explicit_budget: explicit_budget_bytes.is_some(),
            budget_bytes: explicit_budget_bytes,
            last_pressure_check: None,
            cache: None,
        }
    }

    pub(crate) fn ensure_budget(&mut self) -> usize {
        if let Some(b) = self.budget_bytes {
            return b;
        }
        let auto_bytes = auto_expert_cache_budget_bytes();
        self.budget_bytes = Some(auto_bytes);
        self.last_pressure_check = Some(Instant::now());
        if auto_bytes > 0 {
            tracing::info!(
                expert_cache_mib = auto_bytes / (1024 * 1024),
                "enabled bounded scan-resistant MoE hot-expert RAM cache"
            );
        }
        auto_bytes
    }

    /// Shrinks an auto-sized cache when host memory pressure drops the safe budget
    /// below the current cache budget. Explicit user budgets are never overridden.
    pub(crate) fn apply_pressure_budget(&mut self, new_budget: usize) {
        if self.explicit_budget {
            return;
        }
        let current_budget = self.budget_bytes.unwrap_or(0);
        if new_budget >= current_budget {
            return;
        }
        let used = self.cache.as_ref().map_or(0, |c| c.weight() as usize);
        self.budget_bytes = Some(new_budget);
        if new_budget == 0 {
            if self.cache.take().is_some() && used > 0 {
                tracing::info!(
                    freed_mib = used / (1024 * 1024),
                    "cleared MoE expert cache under host memory pressure"
                );
            }
            return;
        }
        if let Some(cache) = self.cache.as_mut() {
            cache.set_capacity(new_budget as u64);
        }
        if used > new_budget {
            let est_items = (new_budget / (256 * 1024)).max(16);
            self.cache = Some(QuickCache::with_weighter(
                est_items,
                new_budget as u64,
                SliceByteWeighter,
            ));
            tracing::info!(
                old_mib = current_budget / (1024 * 1024),
                new_mib = new_budget / (1024 * 1024),
                "trimmed MoE expert cache under host memory pressure"
            );
        }
    }

    pub(crate) fn maybe_trim_for_memory_pressure(&mut self) {
        if self.explicit_budget {
            return;
        }
        let now = Instant::now();
        if let Some(last) = self.last_pressure_check
            && now.duration_since(last) < PRESSURE_CHECK_INTERVAL
        {
            return;
        }
        self.last_pressure_check = Some(now);
        let new_budget = auto_expert_cache_budget_bytes_with_cache(self.used_bytes());
        self.apply_pressure_budget(new_budget);
    }

    pub(crate) fn ensure_cache(
        &mut self,
    ) -> Option<&mut QuickCache<SliceKey, Vec<u8>, SliceByteWeighter>> {
        let budget = self.ensure_budget();
        if budget == 0 {
            return None;
        }
        Some(self.cache.get_or_insert_with(|| {
            // Estimate ~256 KiB per expert slice (min 16 slots for small unit-test budgets).
            let est_items = (budget / (256 * 1024)).max(16);
            QuickCache::with_weighter(est_items, budget as u64, SliceByteWeighter)
        }))
    }

    pub(crate) fn get_and_touch(&mut self, key: SliceKey) -> Option<&[u8]> {
        self.cache.as_mut()?.get(&key).map(Vec::as_slice)
    }

    pub(crate) fn insert(&mut self, key: SliceKey, bytes: &[u8]) {
        self.maybe_trim_for_memory_pressure();
        let budget = self.ensure_budget();
        if budget == 0 || bytes.is_empty() || bytes.len() > budget / 2 {
            return;
        }
        if let Some(cache) = self.ensure_cache() {
            cache.insert(key, bytes.to_vec());
        }
    }

    #[cfg(test)]
    pub(crate) fn new_auto_with_initial_budget(initial_budget: usize) -> Self {
        Self {
            explicit_budget: false,
            budget_bytes: Some(initial_budget),
            last_pressure_check: Some(Instant::now()),
            cache: None,
        }
    }

    #[cfg(test)]
    pub(crate) fn insert_without_pressure_check(&mut self, key: SliceKey, bytes: &[u8]) {
        let budget = self.ensure_budget();
        if budget == 0 || bytes.is_empty() || bytes.len() > budget / 2 {
            return;
        }
        if let Some(cache) = self.ensure_cache() {
            cache.insert(key, bytes.to_vec());
        }
    }

    pub(crate) fn used_bytes(&self) -> usize {
        self.cache.as_ref().map_or(0, |c| c.weight() as usize)
    }

    pub(crate) fn clear(&mut self) {
        if let Some(cache) = self.cache.as_mut() {
            cache.clear();
        }
    }

    pub(crate) fn export_hot_entries(&self) -> Vec<crate::expert_profile::HotSliceEntry> {
        let Some(cache) = self.cache.as_ref() else {
            return Vec::new();
        };
        cache
            .iter()
            .map(|(k, _)| crate::expert_profile::HotSliceEntry {
                shard_idx: k.shard_idx as u32,
                file_offset: k.file_offset,
                len: k.len as u64,
            })
            .collect()
    }
}

/// Computes an adaptive TinyLFU hot-expert RAM cache budget from host total and
/// available RAM:
/// - **Edge (`<= 12 GiB` total):** reserves 1.5 GiB headroom and uses 60% of the
///   remaining available RAM up to 2 GiB (keeps tight MoE models like 30B-A3B
///   swap-free while letting smaller MoEs like OLMoE-1B-7B reach ~100% cache hit
///   rate when multi-GiB headroom is free).
/// - **Standard (`12..48 GiB` total):** reserves 2 GiB headroom and caps at 4 GiB.
/// - **High (`>= 48 GiB` total):** reserves 4 GiB headroom and caps at 32 GiB
///   (caches most/all hot experts on 64 GB unified-memory APUs & workstations).
pub fn auto_expert_cache_budget_for_meminfo(total_bytes: u64, avail_bytes: u64) -> usize {
    auto_expert_cache_budget_for_meminfo_with_swap(total_bytes, avail_bytes, 0)
}

/// Swap-aware variant of [`auto_expert_cache_budget_for_meminfo`].
///
/// On memory-constrained Edge hosts (`<= 12 GiB` total), when `swap_used_bytes`
/// exceeds 64 MiB (e.g. residual `zram0` pages or active background swap), the
/// excess swap footprint is subtracted from `avail_bytes` so the MoE expert cache
/// backs off instead of pushing the host deeper into swap. On larger workstations
/// (`> 12 GiB`), cold desktop swap does not penalize `MemAvailable`.
pub fn auto_expert_cache_budget_for_meminfo_with_swap(
    total_bytes: u64,
    avail_bytes: u64,
    swap_used_bytes: u64,
) -> usize {
    const MIB: u64 = 1024 * 1024;
    const GIB: u64 = 1024 * MIB;
    let is_edge = total_bytes == 0 || total_bytes <= 12 * GIB;
    let swap_penalty = if is_edge {
        swap_used_bytes.saturating_sub(SWAP_GRACE_BYTES)
    } else {
        0
    };
    let effective_avail = avail_bytes.saturating_sub(swap_penalty);
    let (reserve, cap, num, den) = if is_edge {
        (1536 * MIB, 2048 * MIB, 3, 5)
    } else if total_bytes < 48 * GIB {
        (2048 * MIB, 4096 * MIB, 3, 5)
    } else {
        (4096 * MIB, 32 * GIB, 1, 2)
    };
    let target = effective_avail.saturating_sub(reserve).saturating_mul(num) / den;
    target.min(cap) as usize
}

pub(crate) fn parse_meminfo_bytes(content: &str) -> (u64, u64, u64) {
    let mut total_kb = 0u64;
    let mut avail_kb = 0u64;
    let mut swap_total_kb = 0u64;
    let mut swap_free_kb = 0u64;
    for line in content.lines() {
        if let Some(rest) = line.strip_prefix("MemTotal:")
            && let Some(val) = rest.split_whitespace().next()
            && let Ok(kb) = val.parse::<u64>()
        {
            total_kb = kb;
        } else if let Some(rest) = line.strip_prefix("MemAvailable:")
            && let Some(val) = rest.split_whitespace().next()
            && let Ok(kb) = val.parse::<u64>()
        {
            avail_kb = kb;
        } else if let Some(rest) = line.strip_prefix("SwapTotal:")
            && let Some(val) = rest.split_whitespace().next()
            && let Ok(kb) = val.parse::<u64>()
        {
            swap_total_kb = kb;
        } else if let Some(rest) = line.strip_prefix("SwapFree:")
            && let Some(val) = rest.split_whitespace().next()
            && let Ok(kb) = val.parse::<u64>()
        {
            swap_free_kb = kb;
        }
    }
    let swap_used_kb = swap_total_kb.saturating_sub(swap_free_kb);
    (
        total_kb.saturating_mul(1024),
        avail_kb.saturating_mul(1024),
        swap_used_kb.saturating_mul(1024),
    )
}

fn auto_expert_cache_budget_bytes() -> usize {
    auto_expert_cache_budget_bytes_with_cache(0)
}

fn auto_expert_cache_budget_bytes_with_cache(cache_used_bytes: usize) -> usize {
    #[cfg(target_os = "linux")]
    {
        if let Ok(content) = std::fs::read_to_string("/proc/meminfo") {
            let (total_b, avail_b, swap_used_b) = parse_meminfo_bytes(&content);
            if avail_b > 0 {
                // Add back our own already-resident cache bytes so filling the
                // expert cache does not trigger false self-pressure trimming.
                return auto_expert_cache_budget_for_meminfo_with_swap(
                    total_b,
                    avail_b.saturating_add(cache_used_bytes as u64),
                    swap_used_b,
                );
            }
        }
        0
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = cache_used_bytes;
        256 * 1024 * 1024
    }
}
