//! Auto-detected hardware & OS capability profiles.
//!
//! Instead of hardcoding device hostnames, `HardwareProfile` probes four
//! orthogonal traits at runtime:
//! 1. **Memory tier** (`Edge <= 12 GiB`, `Standard 12..48 GiB`, `High >= 48 GiB`)
//! 2. **Memory topology** (`Unified` vs `Discrete`)
//! 3. **OS & storage stack** (`LinuxDmCrypt`, `LinuxNvme`, `MacOsNoCache`, `WindowsNoBuffering`)
//! 4. **GPU backend** (`cuda`, `vulkan`, `metal`, `cpu`)
//!
//! When `probe_gpu` is `false` (used during parent coordinator startup so zero
//! CUDA driver context is pinned while idle), only RAM and storage are probed.

use std::fmt;
use std::path::Path;
use std::str::FromStr;

use serde::{Deserialize, Serialize};

const GIB: u64 = 1024 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MemoryTier {
    /// <= 12 GiB total RAM (e.g., 8 GB Jetson Orin Nano, 8 GB laptop).
    Edge,
    /// 12..48 GiB total RAM (e.g., 16–32 GB laptop / desktop).
    Standard,
    /// >= 48 GiB total RAM (e.g., 64 GB AMD APU, Mac Studio, workstation).
    High,
}

impl MemoryTier {
    pub fn from_total_bytes(total_ram_bytes: u64) -> Self {
        if total_ram_bytes == 0 || total_ram_bytes <= 12 * GIB {
            Self::Edge
        } else if total_ram_bytes < 48 * GIB {
            Self::Standard
        } else {
            Self::High
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Edge => "edge",
            Self::Standard => "standard",
            Self::High => "high",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MemoryTopology {
    Unified,
    Discrete,
}

impl MemoryTopology {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Unified => "unified",
            Self::Discrete => "discrete",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StorageStack {
    LinuxDmCrypt,
    LinuxNvme,
    MacOsNoCache,
    WindowsNoBuffering,
    Generic,
}

impl StorageStack {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::LinuxDmCrypt => "dmcrypt",
            Self::LinuxNvme => "nvme",
            Self::MacOsNoCache => "macos_nocache",
            Self::WindowsNoBuffering => "win_nobuf",
            Self::Generic => "generic",
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ProfileOverride {
    #[default]
    Auto,
    Edge,
    Balanced,
    Performance,
}

impl fmt::Display for ProfileOverride {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Auto => f.write_str("auto"),
            Self::Edge => f.write_str("edge"),
            Self::Balanced => f.write_str("balanced"),
            Self::Performance => f.write_str("performance"),
        }
    }
}

impl FromStr for ProfileOverride {
    type Err = String;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s.trim().to_ascii_lowercase().as_str() {
            "auto" => Ok(Self::Auto),
            "edge" | "low-vram" | "low_vram" => Ok(Self::Edge),
            "balanced" | "standard" => Ok(Self::Balanced),
            "performance" | "perf" | "high" => Ok(Self::Performance),
            other => Err(format!(
                "invalid profile '{other}' (expected auto|edge|balanced|performance)"
            )),
        }
    }
}

/// Resolved capability profile and recommended runtime tuning knobs.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct HardwareProfile {
    pub memory_tier: MemoryTier,
    pub topology: MemoryTopology,
    pub storage: StorageStack,
    pub backend: String,
    pub total_ram_bytes: u64,
    pub recommended_n_batch: u32,
    pub recommended_io_threads: usize,
    pub recommended_cpu_embeddings: bool,
    pub recommended_stream_head: bool,
}

impl HardwareProfile {
    /// Deterministic constructor from already-probed inputs (ideal for testing).
    pub fn from_inputs(
        total_ram_bytes: u64,
        topology: MemoryTopology,
        storage: StorageStack,
        backend: impl Into<String>,
        override_mode: ProfileOverride,
    ) -> Self {
        let detected_tier = MemoryTier::from_total_bytes(total_ram_bytes);
        let memory_tier = match override_mode {
            ProfileOverride::Auto => detected_tier,
            ProfileOverride::Edge => MemoryTier::Edge,
            ProfileOverride::Balanced => MemoryTier::Standard,
            ProfileOverride::Performance => MemoryTier::High,
        };

        // Discrete GPUs gain prefill from 1024 (G4 96 GB: +75% streamed, +8% resident) with
        // no change in decode or resident layers; unified memory stays at 512.
        let recommended_n_batch = match (memory_tier, topology) {
            (MemoryTier::Edge, _) => 256,
            (_, MemoryTopology::Discrete) => 1024,
            (_, MemoryTopology::Unified) => 512,
        };

        let recommended_io_threads = match (storage, memory_tier) {
            (StorageStack::LinuxDmCrypt, _) => 1,
            (StorageStack::LinuxNvme, MemoryTier::High) => 4,
            (
                StorageStack::LinuxNvme
                | StorageStack::MacOsNoCache
                | StorageStack::WindowsNoBuffering,
                _,
            ) => 2,
            (StorageStack::Generic, _) => 1,
        };

        let recommended_cpu_embeddings =
            topology == MemoryTopology::Discrete && memory_tier != MemoryTier::High;
        let recommended_stream_head = override_mode == ProfileOverride::Edge;

        Self {
            memory_tier,
            topology,
            storage,
            backend: backend.into(),
            total_ram_bytes,
            recommended_n_batch,
            recommended_io_threads,
            recommended_cpu_embeddings,
            recommended_stream_head,
        }
    }

    /// Detects the host's hardware & OS profile without initializing GPU drivers
    /// unless `probe_gpu` is `true`.
    pub fn detect(
        storage_path: &Path,
        use_gpu: bool,
        probe_gpu: bool,
        override_mode: ProfileOverride,
    ) -> Self {
        let total_ram_bytes = detect_total_ram_bytes();
        let storage = detect_storage_stack(storage_path);
        let (topology, backend) = if !use_gpu {
            (MemoryTopology::Unified, "cpu".to_string())
        } else if probe_gpu {
            match crate::StreamEngine::probe_gpu_memory(true) {
                Some(_) => (default_os_topology(), default_gpu_backend().to_string()),
                None => (MemoryTopology::Unified, "cpu".to_string()),
            }
        } else {
            (default_os_topology(), default_gpu_backend().to_string())
        };
        let profile = Self::from_inputs(total_ram_bytes, topology, storage, backend, override_mode);
        warn_if_high_zram(
            MemoryTier::from_total_bytes(total_ram_bytes),
            detect_zram_physical_used_bytes(),
        );
        profile
    }

    /// Compact human-readable identifier, e.g. `edge-unified-cuda-dmcrypt`.
    pub fn label(&self) -> String {
        format!(
            "{}-{}-{}-{}",
            self.memory_tier.as_str(),
            self.topology.as_str(),
            self.backend,
            self.storage.as_str(),
        )
    }
}

fn default_os_topology() -> MemoryTopology {
    #[cfg(any(target_os = "macos", target_arch = "aarch64"))]
    {
        MemoryTopology::Unified
    }
    #[cfg(all(target_os = "linux", not(target_arch = "aarch64")))]
    {
        detect_linux_topology_in(Path::new("/sys/class/drm"))
    }
    #[cfg(not(any(target_os = "macos", target_arch = "aarch64", target_os = "linux")))]
    {
        MemoryTopology::Discrete
    }
}

/// Inspects Linux `/sys/class/drm/card*/device` to distinguish integrated UMA GPUs
/// (e.g. Intel UHD/Iris/Arc iGPUs without dedicated local memory sysfs) from discrete
/// NVIDIA, AMD, or Intel Arc GPUs. Falls back to `Discrete` when DRM sysfs is absent.
#[cfg(any(all(target_os = "linux", not(target_arch = "aarch64")), test))]
fn detect_linux_topology_in(sys_drm_dir: &Path) -> MemoryTopology {
    let Ok(entries) = std::fs::read_dir(sys_drm_dir) else {
        return MemoryTopology::Discrete;
    };
    let mut saw_integrated = false;
    for entry in entries.flatten() {
        let name = entry.file_name();
        let Some(name_str) = name.to_str() else {
            continue;
        };
        let Some(suffix) = name_str.strip_prefix("card") else {
            continue;
        };
        if suffix.is_empty() || !suffix.bytes().all(|b| b.is_ascii_digit()) {
            continue;
        }
        let dev = entry.path().join("device");
        let Ok(vendor_raw) = std::fs::read_to_string(dev.join("vendor")) else {
            continue;
        };
        let vendor = vendor_raw.trim().to_ascii_lowercase();
        let has_dedicated_vram =
            dev.join("mem_info_vram_total").exists() || dev.join("lmem_total_bytes").exists();
        match vendor.as_str() {
            // NVIDIA or AMD discrete (conservative: treat AMD as discrete unless explicitly proven UMA).
            "0x10de" | "0x1002" => return MemoryTopology::Discrete,
            // Intel: Arc discrete cards expose local memory sysfs; integrated UHD/Iris/Core Ultra share system RAM.
            "0x8086" if has_dedicated_vram => return MemoryTopology::Discrete,
            "0x8086" => saw_integrated = true,
            _ if has_dedicated_vram => return MemoryTopology::Discrete,
            _ => {}
        }
    }
    if saw_integrated {
        MemoryTopology::Unified
    } else {
        MemoryTopology::Discrete
    }
}

fn default_gpu_backend() -> &'static str {
    #[cfg(target_os = "macos")]
    {
        "metal"
    }
    #[cfg(all(not(target_os = "macos"), feature = "cuda"))]
    {
        "cuda"
    }
    #[cfg(all(not(target_os = "macos"), not(feature = "cuda")))]
    {
        "vulkan"
    }
}

/// Parses Linux `/proc/meminfo` for `MemTotal:`.
pub fn parse_proc_memtotal_bytes(meminfo: &str) -> Option<u64> {
    for line in meminfo.lines() {
        if let Some(rest) = line.strip_prefix("MemTotal:")
            && let Some(kb_str) = rest.split_whitespace().next()
            && let Ok(kb) = kb_str.parse::<u64>()
        {
            return Some(kb.saturating_mul(1024));
        }
    }
    None
}

fn warn_if_high_zram(tier: MemoryTier, zram_phys: u64) {
    if tier == MemoryTier::Edge && zram_phys >= 256 * 1024 * 1024 {
        tracing::warn!(
            zram_phys_mib = zram_phys / (1024 * 1024),
            "compressed zram is holding >= 256 MiB of physical RAM on an edge-memory host; \
             reclaim swap on active zram devices if inference swaps"
        );
    }
}

/// Parses Linux `/sys/block/zram*/mm_stat` for `mem_used_total` (3rd column, bytes
/// of physical RAM currently consumed by compressed zram pages).
pub fn parse_zram_mm_stat_mem_used_bytes(mm_stat: &str) -> Option<u64> {
    let mut parts = mm_stat.split_whitespace();
    let _orig: u64 = parts.next()?.parse().ok()?;
    let _compr: u64 = parts.next()?.parse().ok()?;
    parts.next()?.parse().ok()
}

#[cfg(any(target_os = "linux", test))]
fn detect_zram_physical_used_bytes_in(sys_block_dir: &Path) -> u64 {
    let Ok(entries) = std::fs::read_dir(sys_block_dir) else {
        return 0;
    };
    let mut total = 0u64;
    for entry in entries.flatten() {
        if !entry.file_name().to_string_lossy().starts_with("zram") {
            continue;
        }
        if let Ok(raw) = std::fs::read_to_string(entry.path().join("mm_stat"))
            && let Some(bytes) = parse_zram_mm_stat_mem_used_bytes(&raw)
        {
            total = total.saturating_add(bytes);
        }
    }
    total
}

/// Returns total physical RAM (in bytes) currently held by Linux `zram*` devices.
pub fn detect_zram_physical_used_bytes() -> u64 {
    #[cfg(target_os = "linux")]
    {
        detect_zram_physical_used_bytes_in(Path::new("/sys/block"))
    }
    #[cfg(not(target_os = "linux"))]
    {
        0
    }
}

fn detect_total_ram_bytes() -> u64 {
    #[cfg(target_os = "linux")]
    {
        if let Ok(text) = std::fs::read_to_string("/proc/meminfo")
            && let Some(bytes) = parse_proc_memtotal_bytes(&text)
        {
            return bytes;
        }
    }
    #[cfg(target_os = "macos")]
    {
        let mut memsize: u64 = 0;
        let mut len = std::mem::size_of::<u64>();
        // SAFETY: `hw.memsize` writes a `u64` into `memsize` bounded by `len`.
        let rc = unsafe {
            libc::sysctlbyname(
                c"hw.memsize".as_ptr(),
                (&raw mut memsize).cast::<libc::c_void>(),
                &raw mut len,
                std::ptr::null_mut(),
                0,
            )
        };
        if rc == 0 && len == std::mem::size_of::<u64>() {
            return memsize;
        }
    }
    #[cfg(target_os = "windows")]
    {
        #[repr(C)]
        struct MemoryStatusEx {
            dw_length: u32,
            dw_memory_load: u32,
            ull_total_phys: u64,
            ull_avail_phys: u64,
            ull_total_page_file: u64,
            ull_avail_page_file: u64,
            ull_total_virtual: u64,
            ull_avail_virtual: u64,
            ull_avail_extended_virtual: u64,
        }
        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn GlobalMemoryStatusEx(lp_buffer: *mut MemoryStatusEx) -> i32;
        }
        let mut status = MemoryStatusEx {
            dw_length: std::mem::size_of::<MemoryStatusEx>() as u32,
            dw_memory_load: 0,
            ull_total_phys: 0,
            ull_avail_phys: 0,
            ull_total_page_file: 0,
            ull_avail_page_file: 0,
            ull_total_virtual: 0,
            ull_avail_virtual: 0,
            ull_avail_extended_virtual: 0,
        };
        // SAFETY: `status.dw_length` is initialized to the exact struct size as required by Win32.
        if unsafe { GlobalMemoryStatusEx(&raw mut status) } != 0 {
            return status.ull_total_phys;
        }
    }
    0
}

fn decode_mountinfo_path(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'\\'
            && i + 3 < bytes.len()
            && (b'0'..=b'3').contains(&bytes[i + 1])
            && (b'0'..=b'7').contains(&bytes[i + 2])
            && (b'0'..=b'7').contains(&bytes[i + 3])
        {
            let val =
                ((bytes[i + 1] - b'0') << 6) | ((bytes[i + 2] - b'0') << 3) | (bytes[i + 3] - b'0');
            out.push(val);
            i += 4;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Detects whether `target_path` resides on a Linux device-mapper (`dm-crypt`)
/// mount using `/proc/self/mountinfo` contents.
pub fn is_mountinfo_dmcrypt(mountinfo: &str, target_path: &Path) -> bool {
    let target = target_path.to_string_lossy();
    let mut best_len = 0usize;
    let mut best_is_dm = false;
    for line in mountinfo.lines() {
        let Some((left, right)) = line.split_once(" - ") else {
            continue;
        };
        let left_fields: Vec<&str> = left.split_whitespace().collect();
        let right_fields: Vec<&str> = right.split_whitespace().collect();
        if left_fields.len() < 5 || right_fields.len() < 2 {
            continue;
        }
        let mount_point = decode_mountinfo_path(left_fields[4]);
        let mount_source = right_fields[1];
        let matches = mount_point == "/"
            || target.as_ref() == mount_point
            || target.starts_with(&format!("{mount_point}/"));
        if matches && mount_point.len() >= best_len {
            best_len = mount_point.len();
            best_is_dm =
                mount_source.starts_with("/dev/mapper/") || mount_source.starts_with("/dev/dm-");
        }
    }
    best_is_dm
}

fn detect_storage_stack(path: &Path) -> StorageStack {
    #[cfg(target_os = "linux")]
    {
        let canonical = std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
        if let Ok(mountinfo) = std::fs::read_to_string("/proc/self/mountinfo")
            && is_mountinfo_dmcrypt(&mountinfo, &canonical)
        {
            return StorageStack::LinuxDmCrypt;
        }
        StorageStack::LinuxNvme
    }
    #[cfg(target_os = "macos")]
    {
        let _ = path;
        StorageStack::MacOsNoCache
    }
    #[cfg(target_os = "windows")]
    {
        let _ = path;
        StorageStack::WindowsNoBuffering
    }
    #[cfg(not(any(target_os = "linux", target_os = "macos", target_os = "windows")))]
    {
        let _ = path;
        StorageStack::Generic
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_edge_standard_high_and_overrides_cleanly() {
        let orin = HardwareProfile::from_inputs(
            8 * GIB,
            MemoryTopology::Unified,
            StorageStack::LinuxDmCrypt,
            "cuda",
            ProfileOverride::Auto,
        );
        assert_eq!(orin.memory_tier, MemoryTier::Edge);
        assert_eq!(orin.recommended_n_batch, 256);
        assert_eq!(orin.recommended_io_threads, 1);
        assert!(!orin.recommended_cpu_embeddings);
        assert_eq!(orin.label(), "edge-unified-cuda-dmcrypt");

        let workstation = HardwareProfile::from_inputs(
            64 * GIB,
            MemoryTopology::Discrete,
            StorageStack::LinuxNvme,
            "cuda",
            ProfileOverride::Auto,
        );
        assert_eq!(workstation.memory_tier, MemoryTier::High);
        assert_eq!(workstation.recommended_n_batch, 1024);
        assert_eq!(workstation.recommended_io_threads, 4);
        assert!(!workstation.recommended_cpu_embeddings);
        assert_eq!(workstation.label(), "high-discrete-cuda-nvme");

        let discrete_16g = HardwareProfile::from_inputs(
            16 * GIB,
            MemoryTopology::Discrete,
            StorageStack::WindowsNoBuffering,
            "vulkan",
            ProfileOverride::Balanced,
        );
        assert_eq!(discrete_16g.memory_tier, MemoryTier::Standard);
        assert!(discrete_16g.recommended_cpu_embeddings);
        assert_eq!(discrete_16g.recommended_n_batch, 1024);
        assert_eq!(discrete_16g.recommended_io_threads, 2);
        assert_eq!(discrete_16g.label(), "standard-discrete-vulkan-win_nobuf");

        let forced_edge = HardwareProfile::from_inputs(
            64 * GIB,
            MemoryTopology::Unified,
            StorageStack::MacOsNoCache,
            "metal",
            ProfileOverride::Edge,
        );
        assert_eq!(forced_edge.memory_tier, MemoryTier::Edge);
        assert_eq!(forced_edge.recommended_n_batch, 256);
        assert!(forced_edge.recommended_stream_head);
        assert_eq!(forced_edge.label(), "edge-unified-metal-macos_nocache");

        let generic_perf = HardwareProfile::from_inputs(
            8 * GIB,
            MemoryTopology::Unified,
            StorageStack::Generic,
            "cpu",
            ProfileOverride::Performance,
        );
        assert_eq!(generic_perf.memory_tier, MemoryTier::High);
        assert_eq!(generic_perf.recommended_io_threads, 1);
        assert_eq!(generic_perf.recommended_n_batch, 512);
        assert_eq!(generic_perf.label(), "high-unified-cpu-generic");
    }

    #[test]
    fn parses_profile_override_meminfo_and_mountinfo() {
        assert_eq!(
            "auto".parse::<ProfileOverride>().unwrap(),
            ProfileOverride::Auto
        );
        assert_eq!(
            "edge".parse::<ProfileOverride>().unwrap(),
            ProfileOverride::Edge
        );
        assert_eq!(
            "balanced".parse::<ProfileOverride>().unwrap(),
            ProfileOverride::Balanced
        );
        assert_eq!(
            "performance".parse::<ProfileOverride>().unwrap(),
            ProfileOverride::Performance
        );
        assert_eq!(ProfileOverride::Auto.to_string(), "auto");
        assert_eq!(ProfileOverride::Edge.to_string(), "edge");
        assert_eq!(ProfileOverride::Balanced.to_string(), "balanced");
        assert_eq!(ProfileOverride::Performance.to_string(), "performance");
        assert!("bogus".parse::<ProfileOverride>().is_err());

        let mem = "MemTotal:       7659520 kB\nMemFree:        100000 kB\n";
        assert_eq!(parse_proc_memtotal_bytes(mem), Some(7659520 * 1024));
        assert_eq!(parse_proc_memtotal_bytes("NothingHere: 1"), None);

        let mountinfo = "\
24 1 0:21 / / rw,relatime - tmpfs none rw
50 24 254:0 / /mnt/models rw,relatime - ext4 /dev/mapper/vg_orin-models rw
51 24 259:1 / /mnt/fast rw,relatime - ext4 /dev/nvme0n1p1 rw
";
        assert!(is_mountinfo_dmcrypt(
            mountinfo,
            Path::new("/mnt/models/bench/model.gguf")
        ));
        assert!(!is_mountinfo_dmcrypt(
            mountinfo,
            Path::new("/mnt/fast/model.gguf")
        ));

        let detected = HardwareProfile::detect(Path::new("/"), false, false, ProfileOverride::Auto);
        assert_eq!(detected.backend, "cpu");

        assert_eq!(
            parse_zram_mm_stat_mem_used_bytes(
                "201850880 16567296 55889920 0 55889920 12 0 1234 5678\n"
            ),
            Some(55_889_920)
        );
        assert_eq!(parse_zram_mm_stat_mem_used_bytes("invalid"), None);
        let _ = detect_zram_physical_used_bytes();

        let tmp = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(tmp.path().join("zram0")).unwrap();
        std::fs::create_dir_all(tmp.path().join("nvme0n1")).unwrap();
        std::fs::write(
            tmp.path().join("zram0/mm_stat"),
            "201850880 16567296 300000000 0 300000000 12 0 1234 5678\n",
        )
        .unwrap();
        assert_eq!(detect_zram_physical_used_bytes_in(tmp.path()), 300_000_000);
        assert_eq!(
            detect_zram_physical_used_bytes_in(&tmp.path().join("missing")),
            0
        );
        warn_if_high_zram(MemoryTier::Edge, 300_000_000);
        warn_if_high_zram(MemoryTier::High, 300_000_000);
    }

    #[test]
    fn detects_linux_integrated_vs_discrete_gpu_topology() {
        // Intel integrated GPU (no dedicated VRAM sysfs) -> Unified
        let igpu = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(igpu.path().join("card1/device")).unwrap();
        std::fs::create_dir_all(igpu.path().join("card1-DP-1")).unwrap();
        std::fs::write(igpu.path().join("card1/device/vendor"), "0x8086\n").unwrap();
        assert_eq!(
            detect_linux_topology_in(igpu.path()),
            MemoryTopology::Unified
        );

        // Hybrid laptop (Intel iGPU + NVIDIA dGPU) -> Discrete
        std::fs::create_dir_all(igpu.path().join("card0/device")).unwrap();
        std::fs::write(igpu.path().join("card0/device/vendor"), "0x10de\n").unwrap();
        assert_eq!(
            detect_linux_topology_in(igpu.path()),
            MemoryTopology::Discrete
        );

        // Intel Arc discrete GPU (with lmem_total_bytes) -> Discrete
        let arc = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(arc.path().join("card0/device")).unwrap();
        std::fs::write(arc.path().join("card0/device/vendor"), "0x8086\n").unwrap();
        std::fs::write(
            arc.path().join("card0/device/lmem_total_bytes"),
            "8589934592\n",
        )
        .unwrap();
        assert_eq!(
            detect_linux_topology_in(arc.path()),
            MemoryTopology::Discrete
        );

        // Missing DRM directory -> Discrete fallback
        assert_eq!(
            detect_linux_topology_in(&arc.path().join("missing")),
            MemoryTopology::Discrete
        );
    }
}
