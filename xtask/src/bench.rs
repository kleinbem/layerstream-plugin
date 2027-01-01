//! Pure-Rust bare-metal benchmark round runner (`bench-round`) and regression
//! checker (`check-regressions`) for LayerStream hosts (e.g. Jetson Orin Nano).
//!
//! Uses only the Rust standard library (zero external dependencies) so it compiles
//! in < 1s and runs on bare-metal NixOS/Linux hosts without requiring Python.

use std::collections::BTreeMap;
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread;
use std::time::Duration;

#[derive(Debug, Default, Clone)]
pub(crate) struct BenchRecord {
    pub model: String,
    pub mode: String,
    pub workload: String,
    pub decode_tok_per_s: Option<f64>,
    pub ttft_s: Option<f64>,
    pub turn2_ttft_s: Option<f64>,
    pub ttft_speedup_x: Option<f64>,
    pub peak_rss_mib: Option<f64>,
    pub swap_delta_mib: Option<f64>,
    pub dirty_swap_override: Option<bool>,
    pub joules_per_tok: Option<f64>,
    pub using_gpu: Option<bool>,
    pub backend_name: Option<String>,
}

pub(crate) fn canonical_mode(mode: &str) -> String {
    if let Some(rest) = mode.strip_prefix('r') {
        let digits = rest.bytes().take_while(u8::is_ascii_digit).count();
        if digits > 0 && rest.as_bytes().get(digits) == Some(&b'_') {
            return rest[digits + 1..].to_string();
        }
    }
    mode.to_string()
}

/// Parses Linux `/proc/meminfo` for `(mem_avail_mib, swap_used_mib)`.
pub(crate) fn parse_meminfo_mib(meminfo: &str) -> (Option<f64>, Option<f64>) {
    let mut avail_kb: Option<u64> = None;
    let mut swap_total_kb: Option<u64> = None;
    let mut swap_free_kb: Option<u64> = None;
    for line in meminfo.lines() {
        if let Some(rest) = line.strip_prefix("MemAvailable:") {
            avail_kb = rest.split_whitespace().next().and_then(|s| s.parse().ok());
        } else if let Some(rest) = line.strip_prefix("SwapTotal:") {
            swap_total_kb = rest.split_whitespace().next().and_then(|s| s.parse().ok());
        } else if let Some(rest) = line.strip_prefix("SwapFree:") {
            swap_free_kb = rest.split_whitespace().next().and_then(|s| s.parse().ok());
        }
    }
    let avail = avail_kb.map(|kb| kb as f64 / 1024.0);
    let swap_used = match (swap_total_kb, swap_free_kb) {
        (Some(t), Some(f)) => Some(t.saturating_sub(f) as f64 / 1024.0),
        _ => None,
    };
    (avail, swap_used)
}

/// Parses Linux `/sys/block/zram*/mm_stat` for `(orig_data_bytes, mem_used_total_bytes)`.
pub(crate) fn parse_zram_mm_stat(raw: &str) -> Option<(u64, u64)> {
    let mut parts = raw.split_whitespace();
    let orig: u64 = parts.next()?.parse().ok()?;
    let _compr: u64 = parts.next()?.parse().ok()?;
    let mem_used: u64 = parts.next()?.parse().ok()?;
    Some((orig, mem_used))
}

fn read_zram_stats_mib() -> (f64, f64) {
    let mut orig_bytes = 0u64;
    let mut phys_bytes = 0u64;
    let Ok(entries) = fs::read_dir("/sys/block") else {
        return (0.0, 0.0);
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        if !name.to_string_lossy().starts_with("zram") {
            continue;
        }
        if let Ok(raw) = fs::read_to_string(entry.path().join("mm_stat"))
            && let Some((orig, phys)) = parse_zram_mm_stat(&raw)
        {
            orig_bytes = orig_bytes.saturating_add(orig);
            phys_bytes = phys_bytes.saturating_add(phys);
        }
    }
    let mib = 1024.0 * 1024.0;
    (orig_bytes as f64 / mib, phys_bytes as f64 / mib)
}

/// Strict zero-dependency JSON syntax validator so malformed benchmark objects
/// (e.g. missing numeric values or missing array commas) fail loudly instead of
/// silently turning into `None` metrics.
fn validate_json_syntax(input: &str) -> Result<(), String> {
    struct Scanner<'a> {
        bytes: &'a [u8],
        pos: usize,
    }
    impl<'a> Scanner<'a> {
        fn skip_ws(&mut self) {
            while self.pos < self.bytes.len()
                && matches!(self.bytes[self.pos], b' ' | b'\n' | b'\r' | b'\t')
            {
                self.pos += 1;
            }
        }
        fn peek(&self) -> Option<u8> {
            self.bytes.get(self.pos).copied()
        }
        fn parse_value(&mut self, depth: usize) -> Result<(), String> {
            if depth > 64 {
                return Err("JSON nesting depth exceeded".to_string());
            }
            self.skip_ws();
            match self.peek() {
                Some(b'{') => self.parse_object(depth + 1),
                Some(b'[') => self.parse_array(depth + 1),
                Some(b'"') => self.parse_string(),
                Some(b't') => self.expect_lit(b"true"),
                Some(b'f') => self.expect_lit(b"false"),
                Some(b'n') => self.expect_lit(b"null"),
                Some(b'-' | b'0'..=b'9') => self.parse_number(),
                Some(c) => Err(format!(
                    "unexpected JSON token '{}' at byte {}",
                    c as char, self.pos
                )),
                None => Err("unexpected end of JSON input".to_string()),
            }
        }
        fn expect_lit(&mut self, lit: &[u8]) -> Result<(), String> {
            if self.bytes[self.pos..].starts_with(lit) {
                self.pos += lit.len();
                Ok(())
            } else {
                Err(format!("invalid JSON literal at byte {}", self.pos))
            }
        }
        fn parse_string(&mut self) -> Result<(), String> {
            self.pos += 1;
            while self.pos < self.bytes.len() {
                let b = self.bytes[self.pos];
                self.pos += 1;
                if b == b'"' {
                    return Ok(());
                }
                if b == b'\\' {
                    let Some(&esc) = self.bytes.get(self.pos) else {
                        return Err("unterminated JSON string escape".to_string());
                    };
                    self.pos += 1;
                    if esc == b'u' {
                        if self.pos + 4 > self.bytes.len()
                            || !self.bytes[self.pos..self.pos + 4]
                                .iter()
                                .all(u8::is_ascii_hexdigit)
                        {
                            return Err("invalid \\uXXXX escape in JSON string".to_string());
                        }
                        self.pos += 4;
                    } else if !matches!(esc, b'"' | b'\\' | b'/' | b'b' | b'f' | b'n' | b'r' | b't')
                    {
                        return Err(format!("invalid escape '\\{}' in JSON string", esc as char));
                    }
                } else if b < 0x20 {
                    return Err("unescaped control character in JSON string".to_string());
                }
            }
            Err("unterminated JSON string".to_string())
        }
        fn parse_number(&mut self) -> Result<(), String> {
            if self.peek() == Some(b'-') {
                self.pos += 1;
            }
            match self.peek() {
                Some(b'0') => self.pos += 1,
                Some(b'1'..=b'9') => {
                    while self.peek().is_some_and(|b| b.is_ascii_digit()) {
                        self.pos += 1;
                    }
                }
                _ => return Err(format!("invalid JSON number at byte {}", self.pos)),
            }
            if self.peek() == Some(b'.') {
                self.pos += 1;
                if !self.peek().is_some_and(|b| b.is_ascii_digit()) {
                    return Err(format!("invalid JSON fraction at byte {}", self.pos));
                }
                while self.peek().is_some_and(|b| b.is_ascii_digit()) {
                    self.pos += 1;
                }
            }
            if matches!(self.peek(), Some(b'e' | b'E')) {
                self.pos += 1;
                if matches!(self.peek(), Some(b'+' | b'-')) {
                    self.pos += 1;
                }
                if !self.peek().is_some_and(|b| b.is_ascii_digit()) {
                    return Err(format!("invalid JSON exponent at byte {}", self.pos));
                }
                while self.peek().is_some_and(|b| b.is_ascii_digit()) {
                    self.pos += 1;
                }
            }
            Ok(())
        }
        fn parse_array(&mut self, depth: usize) -> Result<(), String> {
            self.pos += 1;
            self.skip_ws();
            if self.peek() == Some(b']') {
                self.pos += 1;
                return Ok(());
            }
            loop {
                self.parse_value(depth)?;
                self.skip_ws();
                match self.peek() {
                    Some(b',') => self.pos += 1,
                    Some(b']') => {
                        self.pos += 1;
                        return Ok(());
                    }
                    _ => {
                        return Err(format!(
                            "expected ',' or ']' in JSON array at byte {}",
                            self.pos
                        ));
                    }
                }
            }
        }
        fn parse_object(&mut self, depth: usize) -> Result<(), String> {
            self.pos += 1;
            self.skip_ws();
            if self.peek() == Some(b'}') {
                self.pos += 1;
                return Ok(());
            }
            loop {
                self.skip_ws();
                if self.peek() != Some(b'"') {
                    return Err(format!(
                        "expected string key in JSON object at byte {}",
                        self.pos
                    ));
                }
                self.parse_string()?;
                self.skip_ws();
                if self.peek() != Some(b':') {
                    return Err(format!("expected ':' after JSON key at byte {}", self.pos));
                }
                self.pos += 1;
                self.parse_value(depth)?;
                self.skip_ws();
                match self.peek() {
                    Some(b',') => self.pos += 1,
                    Some(b'}') => {
                        self.pos += 1;
                        return Ok(());
                    }
                    _ => {
                        return Err(format!(
                            "expected ',' or '}}' in JSON object at byte {}",
                            self.pos
                        ));
                    }
                }
            }
        }
    }

    let mut scanner = Scanner {
        bytes: input.as_bytes(),
        pos: 0,
    };
    scanner.parse_value(0)?;
    scanner.skip_ws();
    if scanner.pos != scanner.bytes.len() {
        return Err(format!(
            "trailing garbage after JSON value at byte {}",
            scanner.pos
        ));
    }
    Ok(())
}

/// Minimal zero-dependency parser for flat JSON benchmark record arrays (`[{...}, ...]`).
/// Rejects truncated, unclosed, or malformed top-level JSON arrays/objects.
pub(crate) fn parse_bench_json_array(text: &str) -> Result<Vec<BenchRecord>, String> {
    validate_json_syntax(text)?;
    let trimmed = text.trim();
    if !trimmed.starts_with('[') || !trimmed.ends_with(']') {
        return Err("expected a complete JSON array '[...]'".to_string());
    }
    let inner = &trimmed[1..trimmed.len() - 1];
    let mut out = Vec::new();
    let bytes = inner.as_bytes();
    let mut i = 0;
    let mut depth = 0usize;
    let mut obj_start: Option<usize> = None;
    let mut in_str = false;
    let mut escape = false;

    while i < bytes.len() {
        let b = bytes[i];
        if in_str {
            if escape {
                escape = false;
            } else if b == b'\\' {
                escape = true;
            } else if b == b'"' {
                in_str = false;
            }
            i += 1;
            continue;
        }
        match b {
            b'"' => in_str = true,
            b'{' => {
                if depth == 0 {
                    obj_start = Some(i);
                }
                depth += 1;
            }
            b'}' => {
                if depth == 0 {
                    return Err("unexpected '}' in benchmark JSON".to_string());
                }
                depth -= 1;
                if depth == 0
                    && let Some(start) = obj_start.take()
                {
                    out.push(parse_bench_object(&inner[start..=i])?);
                }
            }
            b',' | b' ' | b'\n' | b'\r' | b'\t' if depth == 0 => {}
            _ if depth == 0 => {
                return Err(format!(
                    "unexpected token '{}' outside JSON object in benchmark array",
                    b as char
                ));
            }
            _ => {}
        }
        i += 1;
    }
    if in_str || depth != 0 || obj_start.is_some() {
        return Err("incomplete or truncated JSON object in benchmark file".to_string());
    }
    Ok(out)
}

fn find_json_field<'a>(obj: &'a str, key: &str) -> Option<&'a str> {
    let needle = format!("\"{key}\"");
    let mut search = obj;
    while let Some(idx) = search.find(&needle) {
        let after = search[idx + needle.len()..].trim_start();
        if let Some(rest) = after.strip_prefix(':') {
            return Some(rest.trim_start());
        }
        search = &search[idx + needle.len()..];
    }
    None
}

fn parse_hex4(chars: &mut std::str::Chars<'_>) -> Option<u16> {
    let mut val = 0u16;
    for _ in 0..4 {
        let d = chars.next()?.to_digit(16)? as u16;
        val = (val << 4) | d;
    }
    Some(val)
}

fn json_str_field(obj: &str, key: &str) -> Option<String> {
    let val = find_json_field(obj, key)?;
    let rest = val.strip_prefix('"')?;
    let mut out = String::new();
    let mut chars = rest.chars();
    while let Some(c) = chars.next() {
        match c {
            '"' => return Some(out),
            '\\' => match chars.next()? {
                '"' => out.push('"'),
                '\\' => out.push('\\'),
                '/' => out.push('/'),
                'b' => out.push('\u{0008}'),
                'f' => out.push('\u{000c}'),
                'n' => out.push('\n'),
                'r' => out.push('\r'),
                't' => out.push('\t'),
                'u' => {
                    let code = parse_hex4(&mut chars)?;
                    if (0xD800..=0xDBFF).contains(&code) {
                        if chars.next()? != '\\' || chars.next()? != 'u' {
                            return None;
                        }
                        let low = parse_hex4(&mut chars)?;
                        if !(0xDC00..=0xDFFF).contains(&low) {
                            return None;
                        }
                        let cp = 0x10000
                            + (((u32::from(code) - 0xD800) << 10) | (u32::from(low) - 0xDC00));
                        out.push(char::from_u32(cp)?);
                    } else if (0xDC00..=0xDFFF).contains(&code) {
                        return None;
                    } else {
                        out.push(char::from_u32(u32::from(code))?);
                    }
                }
                _ => return None,
            },
            other => out.push(other),
        }
    }
    None
}

fn json_f64_field(obj: &str, key: &str) -> Result<Option<f64>, String> {
    let Some(val) = find_json_field(obj, key) else {
        return Ok(None);
    };
    if val.starts_with("null") {
        return Ok(None);
    }
    let end = val
        .find([',', '}', ']', ' ', '\n', '\r', '\t'])
        .unwrap_or(val.len());
    let raw = &val[..end];
    let parsed = raw
        .parse::<f64>()
        .map_err(|_| format!("invalid numeric field '{key}': {raw}"))?;
    if !parsed.is_finite() {
        return Err(format!("non-finite numeric field '{key}': {raw}"));
    }
    Ok(Some(parsed))
}

fn json_bool_field(obj: &str, key: &str) -> Option<bool> {
    let val = find_json_field(obj, key)?;
    if val.starts_with("true") {
        Some(true)
    } else if val.starts_with("false") {
        Some(false)
    } else {
        None
    }
}

fn parse_bench_object(obj: &str) -> Result<BenchRecord, String> {
    let model = json_str_field(obj, "model")
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "benchmark record missing required 'model' string".to_string())?;
    let raw_mode = json_str_field(obj, "mode")
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "benchmark record missing required 'mode' string".to_string())?;
    let workload = json_str_field(obj, "workload")
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "benchmark record missing required 'workload' string".to_string())?;

    let decode_tok_per_s = json_f64_field(obj, "decode_tok_per_s")?;
    let ttft_s = json_f64_field(obj, "ttft_s")?;
    let turn2_ttft_s = json_f64_field(obj, "turn2_ttft_s")?;
    let ttft_speedup_x = json_f64_field(obj, "ttft_speedup_x")?;

    if workload == "multi_turn_prefix_reuse" {
        if turn2_ttft_s.is_none() {
            return Err(format!(
                "benchmark record '{model}/{raw_mode}/{workload}' missing required 'turn2_ttft_s'"
            ));
        }
    } else if decode_tok_per_s.is_none() || ttft_s.is_none() {
        return Err(format!(
            "benchmark record '{model}/{raw_mode}/{workload}' missing required 'decode_tok_per_s' or 'ttft_s'"
        ));
    }

    Ok(BenchRecord {
        model,
        mode: canonical_mode(&raw_mode),
        workload,
        decode_tok_per_s,
        ttft_s,
        turn2_ttft_s,
        ttft_speedup_x,
        peak_rss_mib: json_f64_field(obj, "peak_rss_mib")?,
        swap_delta_mib: json_f64_field(obj, "swap_delta_mib")?,
        dirty_swap_override: json_bool_field(obj, "dirty_swap_override"),
        joules_per_tok: json_f64_field(obj, "joules_per_tok")?,
        using_gpu: json_bool_field(obj, "using_gpu"),
        backend_name: json_str_field(obj, "backend_name"),
    })
}

type RecordKey = (String, String, String);

fn load_round_records(round_dir: &Path) -> Result<BTreeMap<RecordKey, Vec<BenchRecord>>, String> {
    let mut records: BTreeMap<RecordKey, Vec<BenchRecord>> = BTreeMap::new();
    let mut paths: Vec<PathBuf> = fs::read_dir(round_dir)
        .map_err(|e| format!("failed to read {}: {e}", round_dir.display()))?
        .filter_map(Result::ok)
        .map(|e| e.path())
        .filter(|p| p.extension().and_then(|s| s.to_str()) == Some("json"))
        .collect();
    paths.sort();

    for path in paths {
        if path.file_name().and_then(|s| s.to_str()) == Some("hardware.json") {
            continue;
        }
        let text =
            fs::read_to_string(&path).map_err(|e| format!("read {}: {e}", path.display()))?;
        let parsed = parse_bench_json_array(&text)
            .map_err(|e| format!("malformed benchmark JSON {}: {e}", path.display()))?;
        for rec in parsed {
            let key = (rec.model.clone(), rec.mode.clone(), rec.workload.clone());
            records.entry(key).or_default().push(rec);
        }
    }
    Ok(records)
}

fn extract_graph_splits(text: &str) -> Vec<usize> {
    let mut out = Vec::new();
    for line in text.lines() {
        if !line.contains("sched_reserve:")
            || (!line.contains("graph:") && !line.contains("graph ("))
        {
            continue;
        }
        if let Some(idx) = line.find("splits") {
            let after = line[idx + "splits".len()..].trim_start();
            if let Some(eq) = after.strip_prefix('=') {
                let segment = eq.split(',').next().unwrap_or(eq);
                for part in segment.split('/') {
                    let digits: String = part
                        .trim_start()
                        .chars()
                        .take_while(char::is_ascii_digit)
                        .collect();
                    if let Ok(n) = digits.parse::<usize>() {
                        out.push(n);
                    }
                }
            }
        }
    }
    out
}

fn has_nvme_timeout(text: &str) -> bool {
    for line in text.lines() {
        let lower = line.to_ascii_lowercase();
        if lower.contains("timeout") && (lower.contains("nvme") || lower.contains("i/o tag")) {
            return true;
        }
    }
    false
}

pub(crate) fn scan_logs(logs_dir: &Path, max_splits: usize) -> Vec<String> {
    let mut failures = Vec::new();
    let Ok(entries) = fs::read_dir(logs_dir) else {
        return failures;
    };
    let mut paths: Vec<PathBuf> = entries
        .filter_map(Result::ok)
        .map(|e| e.path())
        .filter(|p| p.extension().and_then(|s| s.to_str()) == Some("log"))
        .collect();
    paths.sort();

    for log_path in paths {
        let name = log_path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("log");
        let Ok(bytes) = fs::read(&log_path) else {
            continue;
        };
        let text = String::from_utf8_lossy(&bytes);
        let cpu_lines: Vec<&str> = text
            .lines()
            .filter(|l| l.contains("assigned to device CPU"))
            .collect();
        if !cpu_lines.is_empty() {
            failures.push(format!(
                "FAIL [log:{name}] {} layer(s) silently assigned to CPU (first: {})",
                cpu_lines.len(),
                cpu_lines[0].trim()
            ));
        }
        for splits in extract_graph_splits(&text) {
            if splits > max_splits {
                failures.push(format!(
                    "FAIL [log:{name}] ggml graph splits={splits} exceeds max {max_splits}"
                ));
                break;
            }
        }
        if has_nvme_timeout(&text) {
            failures.push(format!(
                "FAIL [log:{name}] NVMe/PCIe I/O timeout detected in log"
            ));
        }
    }
    failures
}

struct RegressionThresholds {
    max_tps_drop_pct: f64,
    max_ttft_rise_pct: f64,
    max_rss_jump_mib: f64,
    max_swap_mib: f64,
    max_splits: usize,
    strict: bool,
}

impl Default for RegressionThresholds {
    fn default() -> Self {
        Self {
            max_tps_drop_pct: 10.0,
            max_ttft_rise_pct: 15.0,
            max_rss_jump_mib: 350.0,
            max_swap_mib: 32.0,
            max_splits: 4,
            strict: false,
        }
    }
}

fn check_pair(
    key: &RecordKey,
    base: Option<&BenchRecord>,
    cand: &BenchRecord,
    cfg: &RegressionThresholds,
) -> (String, Vec<String>, Vec<String>) {
    let (model, mode, workload) = key;
    let mut warns = Vec::new();
    let mut fails = Vec::new();

    match cand.swap_delta_mib {
        Some(c_swap) if c_swap > cfg.max_swap_mib => {
            fails.push(format!(
                "FAIL [{model} {workload}] swap delta +{c_swap:.1} MiB exceeds {:.1} MiB",
                cfg.max_swap_mib
            ));
        }
        None if cand.dirty_swap_override == Some(true) => {
            warns.push(format!(
                "WARN [{model} {workload}] swap delta unavailable (waived via --allow-dirty-swap); threshold {:.1} MiB could not be verified",
                cfg.max_swap_mib
            ));
        }
        _ => {}
    }

    if cand.using_gpu == Some(true)
        && cand
            .backend_name
            .as_deref()
            .is_some_and(|b| b.eq_ignore_ascii_case("cpu"))
    {
        fails.push(format!(
            "FAIL [{model} {workload}] GPU requested but backend_name is CPU"
        ));
    }

    let b_rss = base.and_then(|b| b.peak_rss_mib);
    let c_rss = cand.peak_rss_mib;
    match (b_rss, c_rss) {
        (Some(br), Some(cr)) => {
            let rss_delta = cr - br;
            if rss_delta > cfg.max_rss_jump_mib {
                fails.push(format!(
                    "FAIL [{model} {workload}] peak RSS jumped +{rss_delta:.0} MiB ({br:.0} -> {cr:.0} MiB)"
                ));
            }
        }
        (Some(br), None) => {
            warns.push(format!(
                "WARN [{model} {workload}] candidate missing peak_rss_mib (baseline {br:.0} MiB)"
            ));
        }
        _ => {}
    }

    if workload == "multi_turn_prefix_reuse" {
        let b_t2_val = base.and_then(|b| b.turn2_ttft_s);
        let c_t2_val = cand.turn2_ttft_s;
        match (b_t2_val, c_t2_val) {
            (Some(bt2), Some(ct2)) if bt2 > 0.0 => {
                let ttft_pct = (ct2 / bt2 - 1.0) * 100.0;
                if ttft_pct > cfg.max_ttft_rise_pct {
                    warns.push(format!(
                        "WARN [{model} {workload}] turn2 TTFT rose {ttft_pct:+.1}% ({bt2:.2}s -> {ct2:.2}s)"
                    ));
                }
            }
            (Some(bt2), None) => {
                warns.push(format!(
                    "WARN [{model} {workload}] candidate missing turn2_ttft_s (baseline {bt2:.3}s)"
                ));
            }
            _ => {}
        }
        let b_t2 = b_t2_val.map_or_else(|| "—".to_string(), |v| format!("{v:.3}"));
        let c_t2 = c_t2_val.map_or_else(|| "—".to_string(), |v| format!("{v:.3}"));
        let spd = cand
            .ttft_speedup_x
            .map_or_else(|| "—".to_string(), |v| format!("{v:.2}"));
        let c_rss_s = c_rss.map_or_else(|| "—".to_string(), |v| format!("{v:.0} MiB"));
        let row = format!(
            "| `{model}` | `{mode}` | `multi_turn` | {b_t2} s | {c_t2} s | {spd}x TTFT | {c_rss_s} | — |"
        );
        return (row, warns, fails);
    }

    let b_tps = base.and_then(|b| b.decode_tok_per_s);
    let c_tps = cand.decode_tok_per_s;
    let b_ttft = base.and_then(|b| b.ttft_s);
    let c_ttft = cand.ttft_s;
    let c_j = cand.joules_per_tok;

    let mut delta_str = "new".to_string();
    match (b_tps, c_tps) {
        (Some(bt), Some(ct)) if bt > 0.0 => {
            let pct = (ct / bt - 1.0) * 100.0;
            delta_str = format!("{pct:+.1}%");
            if pct < -cfg.max_tps_drop_pct {
                warns.push(format!(
                    "WARN [{model} {workload}] decode tok/s dropped {pct:+.1}% ({bt:.3} -> {ct:.3})"
                ));
            }
        }
        (Some(bt), None) => {
            warns.push(format!(
                "WARN [{model} {workload}] candidate missing decode_tok_per_s (baseline {bt:.3})"
            ));
        }
        _ => {}
    }

    match (b_ttft, c_ttft) {
        (Some(bt), Some(ct)) if bt > 0.0 => {
            let ttft_pct = (ct / bt - 1.0) * 100.0;
            if ttft_pct > cfg.max_ttft_rise_pct {
                warns.push(format!(
                    "WARN [{model} {workload}] TTFT rose {ttft_pct:+.1}% ({bt:.2}s -> {ct:.2}s)"
                ));
            }
        }
        (Some(bt), None) => {
            warns.push(format!(
                "WARN [{model} {workload}] candidate missing ttft_s (baseline {bt:.3}s)"
            ));
        }
        _ => {}
    }

    let b_tps_s = b_tps.map_or_else(|| "—".to_string(), |v| format!("{v:.3}"));
    let c_tps_s = c_tps.map_or_else(|| "—".to_string(), |v| format!("{v:.3}"));
    let c_rss_s = c_rss.map_or_else(|| "—".to_string(), |v| format!("{v:.0} MiB"));
    let c_j_s = c_j.map_or_else(|| "—".to_string(), |v| format!("{v:.2}"));
    let row = format!(
        "| `{model}` | `{mode}` | `{workload}` | {b_tps_s} | {c_tps_s} | {delta_str} | {c_rss_s} | {c_j_s} |"
    );
    (row, warns, fails)
}

fn run_check_regressions(
    baseline: &Path,
    candidate: &Path,
    logs_dir: Option<&Path>,
    cfg: &RegressionThresholds,
) -> Result<(), String> {
    let base_map = load_round_records(baseline)?;
    if base_map.is_empty() {
        return Err(format!(
            "no benchmark JSON records found in baseline {}",
            baseline.display()
        ));
    }
    let cand_map = load_round_records(candidate)?;
    if cand_map.is_empty() {
        return Err(format!(
            "no benchmark JSON records found in {}",
            candidate.display()
        ));
    }

    println!(
        "| Model | Mode | Workload | Baseline `tok/s` | Candidate `tok/s` | Delta | Peak RSS | `J/tok` |"
    );
    println!("|---|---|---|---:|---:|---:|---:|---:|");

    let mut all_warns = Vec::new();
    let mut all_fails = Vec::new();
    for (key, cands) in &cand_map {
        let base_recs = base_map.get(key);
        if let Some(recs) = base_recs
            && recs.len() > 1
        {
            all_warns.push(format!(
                "WARN [{} {}] {} duplicate baseline records for key",
                key.0,
                key.2,
                recs.len()
            ));
        }
        if cands.len() > 1 {
            all_warns.push(format!(
                "WARN [{} {}] {} duplicate candidate records for key",
                key.0,
                key.2,
                cands.len()
            ));
        }
        let base = base_recs.and_then(|recs| recs.first());
        for cand in cands {
            let (row, warns, fails) = check_pair(key, base, cand, cfg);
            println!("{row}");
            all_warns.extend(warns);
            all_fails.extend(fails);
        }
    }

    if let Some(explicit_logs) = logs_dir {
        if !explicit_logs.is_dir() {
            return Err(format!(
                "--logs-dir {} is not a directory",
                explicit_logs.display()
            ));
        }
        all_fails.extend(scan_logs(explicit_logs, cfg.max_splits));
    } else if candidate.is_dir() {
        all_fails.extend(scan_logs(candidate, cfg.max_splits));
    }

    println!();
    if !all_warns.is_empty() {
        println!("### Warnings");
        for w in &all_warns {
            println!("- {w}");
        }
    }
    if !all_fails.is_empty() {
        println!("### Failures");
        for f in &all_fails {
            println!("- {f}");
        }
    }

    if !all_fails.is_empty() {
        return Err(format!(
            "regression check failed with {} failure(s)",
            all_fails.len()
        ));
    }
    if cfg.strict && !all_warns.is_empty() {
        return Err(format!(
            "strict regression check failed with {} warning(s)",
            all_warns.len()
        ));
    }
    let base_name = baseline
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("baseline");
    let checked_count: usize = cand_map.values().map(Vec::len).sum();
    println!("PASS: {checked_count} records verified against {base_name}.");
    Ok(())
}

fn next_flag_val<'a>(args: &'a [String], i: &mut usize, flag: &str) -> Result<&'a str, String> {
    *i += 1;
    args.get(*i)
        .map(String::as_str)
        .ok_or_else(|| format!("missing value for {flag}"))
}

pub fn cmd_check_regressions(args: &[String]) -> Result<(), String> {
    let mut baseline: Option<PathBuf> = None;
    let mut candidate: Option<PathBuf> = None;
    let mut logs_dir: Option<PathBuf> = None;
    let mut cfg = RegressionThresholds::default();

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--baseline" => {
                baseline = Some(PathBuf::from(next_flag_val(args, &mut i, "--baseline")?))
            }
            "--candidate" => {
                candidate = Some(PathBuf::from(next_flag_val(args, &mut i, "--candidate")?))
            }
            "--logs-dir" => {
                logs_dir = Some(PathBuf::from(next_flag_val(args, &mut i, "--logs-dir")?))
            }
            "--max-tps-drop-pct" => {
                cfg.max_tps_drop_pct = next_flag_val(args, &mut i, "--max-tps-drop-pct")?
                    .parse()
                    .map_err(|_| "invalid --max-tps-drop-pct".to_string())?;
            }
            "--max-ttft-rise-pct" => {
                cfg.max_ttft_rise_pct = next_flag_val(args, &mut i, "--max-ttft-rise-pct")?
                    .parse()
                    .map_err(|_| "invalid --max-ttft-rise-pct".to_string())?;
            }
            "--max-rss-jump-mib" => {
                cfg.max_rss_jump_mib = next_flag_val(args, &mut i, "--max-rss-jump-mib")?
                    .parse()
                    .map_err(|_| "invalid --max-rss-jump-mib".to_string())?;
            }
            "--max-swap-mib" => {
                cfg.max_swap_mib = next_flag_val(args, &mut i, "--max-swap-mib")?
                    .parse()
                    .map_err(|_| "invalid --max-swap-mib".to_string())?;
            }
            "--max-splits" => {
                cfg.max_splits = next_flag_val(args, &mut i, "--max-splits")?
                    .parse()
                    .map_err(|_| "invalid --max-splits".to_string())?;
            }
            "--strict" => cfg.strict = true,
            other => return Err(format!("unknown check-regressions flag: {other}")),
        }
        i += 1;
    }

    let baseline = baseline
        .ok_or("usage: cargo xtask check-regressions --baseline <dir> --candidate <dir>")?;
    let candidate = candidate
        .ok_or("usage: cargo xtask check-regressions --baseline <dir> --candidate <dir>")?;
    run_check_regressions(&baseline, &candidate, logs_dir.as_deref(), &cfg)
}

fn apply_round_overrides(
    cases: &mut [(String, PathBuf, Vec<String>)],
    allow_dirty_swap: bool,
    max_zram_phys_mib: f64,
    max_disk_swap_mib: f64,
) {
    let zram_str = format!("{max_zram_phys_mib}");
    let disk_str = format!("{max_disk_swap_mib}");
    for (_, _, extra) in cases {
        if !extra.iter().any(|a| a == "--max-zram-phys-mib") {
            extra.push("--max-zram-phys-mib".to_string());
            extra.push(zram_str.clone());
        }
        if !extra.iter().any(|a| a == "--max-disk-swap-mib") {
            extra.push("--max-disk-swap-mib".to_string());
            extra.push(disk_str.clone());
        }
        if allow_dirty_swap && !extra.iter().any(|a| a == "--allow-dirty-swap") {
            extra.push("--allow-dirty-swap".to_string());
        }
    }
}

fn run_case(
    bench_bin: &Path,
    out_dir: &Path,
    name: &str,
    model: &Path,
    extra_args: &[String],
    cooldown_s: u64,
) -> Result<(), String> {
    let json_path = out_dir.join(format!("{name}.json"));
    let log_path = out_dir.join(format!("{name}.log"));
    println!("==> Running {name} ...");
    let jf =
        File::create(&json_path).map_err(|e| format!("create {}: {e}", json_path.display()))?;
    let lf = File::create(&log_path).map_err(|e| format!("create {}: {e}", log_path.display()))?;

    let status = Command::new(bench_bin)
        .arg("--model")
        .arg(model)
        .args(extra_args)
        .stdout(Stdio::from(jf))
        .stderr(Stdio::from(lf))
        .status()
        .map_err(|e| format!("spawn {}: {e}", bench_bin.display()))?;
    if !status.success() {
        return Err(format!("bench case '{name}' exited with status {status}"));
    }
    if cooldown_s > 0 {
        thread::sleep(Duration::from_secs(cooldown_s));
    }
    Ok(())
}

pub fn cmd_bench_round(args: &[String]) -> Result<(), String> {
    let mut round: Option<String> = None;
    let mut bench_bin: Option<PathBuf> = None;
    let mut models_dir: Option<PathBuf> = None;
    let mut out_dir: Option<PathBuf> = None;
    let mut baseline: Option<PathBuf> = None;
    let mut mtp_model: Option<PathBuf> = None;
    let mut hybrid_model: Option<PathBuf> = None;
    let mut cooldown_s: u64 = 3;
    let mut min_mem_mib: f64 = 3800.0;
    let mut max_zram_phys_mib: f64 = 256.0;
    let mut max_disk_swap_mib: f64 = 64.0;
    let mut allow_dirty_swap = false;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--round" => round = Some(next_flag_val(args, &mut i, "--round")?.to_string()),
            "--bench" => bench_bin = Some(PathBuf::from(next_flag_val(args, &mut i, "--bench")?)),
            "--models-dir" => {
                models_dir = Some(PathBuf::from(next_flag_val(args, &mut i, "--models-dir")?));
            }
            "--out-dir" => out_dir = Some(PathBuf::from(next_flag_val(args, &mut i, "--out-dir")?)),
            "--baseline" => {
                baseline = Some(PathBuf::from(next_flag_val(args, &mut i, "--baseline")?))
            }
            "--mtp-model" => {
                mtp_model = Some(PathBuf::from(next_flag_val(args, &mut i, "--mtp-model")?))
            }
            "--hybrid-model" => {
                hybrid_model = Some(PathBuf::from(next_flag_val(
                    args,
                    &mut i,
                    "--hybrid-model",
                )?));
            }
            "--cooldown" => {
                cooldown_s = next_flag_val(args, &mut i, "--cooldown")?
                    .parse()
                    .map_err(|_| "invalid --cooldown".to_string())?;
            }
            "--min-mem-mib" => {
                min_mem_mib = next_flag_val(args, &mut i, "--min-mem-mib")?
                    .parse()
                    .map_err(|_| "invalid --min-mem-mib".to_string())?;
            }
            "--max-zram-phys-mib" => {
                let val: f64 = next_flag_val(args, &mut i, "--max-zram-phys-mib")?
                    .parse()
                    .map_err(|_| "invalid --max-zram-phys-mib".to_string())?;
                if !val.is_finite() || val < 0.0 {
                    return Err("--max-zram-phys-mib must be finite and non-negative".to_string());
                }
                max_zram_phys_mib = val;
            }
            "--max-disk-swap-mib" => {
                let val: f64 = next_flag_val(args, &mut i, "--max-disk-swap-mib")?
                    .parse()
                    .map_err(|_| "invalid --max-disk-swap-mib".to_string())?;
                if !val.is_finite() || val < 0.0 {
                    return Err("--max-disk-swap-mib must be finite and non-negative".to_string());
                }
                max_disk_swap_mib = val;
            }
            "--allow-dirty-swap" => allow_dirty_swap = true,
            other => return Err(format!("unknown bench-round flag: {other}")),
        }
        i += 1;
    }

    let r = round.ok_or("usage: cargo xtask bench-round --round <r> --bench <bin> --models-dir <dir> --out-dir <dir>")?;
    let bench_bin = bench_bin.ok_or("missing --bench <path>")?;
    let m = models_dir.ok_or("missing --models-dir <dir>")?;
    let out_dir = out_dir.ok_or("missing --out-dir <dir>")?;

    if let Ok(meminfo) = fs::read_to_string("/proc/meminfo") {
        let (mem_avail, swap_used) = parse_meminfo_mib(&meminfo);
        if let Some(avail) = mem_avail {
            println!("Host MemAvailable: {avail:.0} MiB");
            if avail < min_mem_mib {
                eprintln!(
                    "WARNING: MemAvailable ({avail:.0} MiB) < {min_mem_mib:.0} MiB — \
                     stop heavy background services (e.g. mesh-llm, frigate) for clean numbers!"
                );
            }
        }
        let (zram_orig_mib, zram_phys_mib) = read_zram_stats_mib();
        if zram_phys_mib > 0.0 {
            println!(
                "Host zram: {zram_phys_mib:.1} MiB physical RAM ({zram_orig_mib:.0} MiB logical)"
            );
        }
        if let Some(total_swap) = swap_used {
            let disk_swap = (total_swap - zram_orig_mib).max(0.0);
            println!("Host SwapUsed: {total_swap:.0} MiB (disk={disk_swap:.0} MiB)");
            let dirty_zram = zram_phys_mib > max_zram_phys_mib;
            let dirty_disk = disk_swap > max_disk_swap_mib;
            if dirty_zram || dirty_disk {
                let msg = format!(
                    "Host swap is dirty (zram_phys={zram_phys_mib:.1} MiB > {max_zram_phys_mib:.0} MiB or \
                     disk_swap={disk_swap:.0} MiB > {max_disk_swap_mib:.0} MiB). \
                     Clear swap (e.g. `sudo swapoff /dev/zram0 && sudo swapon /dev/zram0` or reboot) \
                     or pass --allow-dirty-swap to override."
                );
                if allow_dirty_swap {
                    eprintln!("WARNING: {msg}");
                } else {
                    return Err(msg);
                }
            }
        }
    }

    if out_dir.is_dir() {
        let has_existing = fs::read_dir(&out_dir)
            .map_err(|e| format!("read_dir {}: {e}", out_dir.display()))?
            .filter_map(Result::ok)
            .any(|e| {
                matches!(
                    e.path().extension().and_then(|s| s.to_str()),
                    Some("json" | "log")
                )
            });
        if has_existing {
            return Err(format!(
                "output directory {} already contains .json/.log results; use a fresh --out-dir to avoid mixing rounds",
                out_dir.display()
            ));
        }
    }
    fs::create_dir_all(&out_dir)
        .map_err(|e| format!("create_dir_all {}: {e}", out_dir.display()))?;

    let s = |v: &str| v.to_string();
    let draft_q25 = m
        .join("qwen2.5-0.5b-instruct-q4_k_m.gguf")
        .display()
        .to_string();
    let draft_q3 = m.join("Qwen3-0.6B-Q4_K_M.gguf").display().to_string();

    let mut cases: Vec<(String, PathBuf, Vec<String>)> = vec![
        (
            format!("{r}_olmoe_r0_cached"),
            m.join("OLMoE-1B-7B-0125-Instruct-Q2_K.gguf"),
            vec![
                s("--mode"),
                format!("{r}_olmoe_r0_sparse_cached"),
                s("--resident-layers"),
                s("0"),
                s("--kv-cache-type"),
                s("q8_0"),
                s("--keep-expert-cache"),
                s("--warmup"),
                s("--reps"),
                s("3"),
            ],
        ),
        (
            format!("{r}_14b_b5400_draft05b"),
            m.join("Qwen2.5-14B-Instruct-Q4_K_M.gguf"),
            vec![
                s("--draft-model"),
                draft_q25.clone(),
                s("--mode"),
                format!("{r}_14b_b5400_draft05b"),
                s("--vram-budget-mb"),
                s("5400"),
                s("--kv-cache-type"),
                s("q8_0"),
                s("--ngram"),
                s("--warmup"),
                s("--reps"),
                s("3"),
            ],
        ),
        (
            format!("{r}_14b_auto_draft05b"),
            m.join("Qwen2.5-14B-Instruct-Q4_K_M.gguf"),
            vec![
                s("--draft-model"),
                draft_q25.clone(),
                s("--mode"),
                format!("{r}_14b_auto_draft05b"),
                s("--vram-budget-mb"),
                s("auto"),
                s("--kv-cache-type"),
                s("q8_0"),
                s("--ngram"),
                s("--multi-turn"),
                s("--warmup"),
                s("--reps"),
                s("3"),
            ],
        ),
        (
            format!("{r}_qwen3_30b_a3b_draft06b_open"),
            m.join("Qwen3-30B-A3B-Q4_K_M.gguf"),
            vec![
                s("--draft-model"),
                draft_q3.clone(),
                s("--mode"),
                format!("{r}_qwen3_30b_a3b_r0_draft06b"),
                s("--resident-layers"),
                s("0"),
                s("--kv-cache-type"),
                s("q8_0"),
                s("--ngram"),
                s("--chat"),
                s("--workload"),
                s("open_ended"),
                s("--max-tokens"),
                s("32"),
                s("--reps"),
                s("2"),
            ],
        ),
        (
            format!("{r}_qwen3_30b_a3b_draft06b_code"),
            m.join("Qwen3-30B-A3B-Q4_K_M.gguf"),
            vec![
                s("--draft-model"),
                draft_q3,
                s("--mode"),
                format!("{r}_qwen3_30b_a3b_r0_draft06b"),
                s("--resident-layers"),
                s("0"),
                s("--kv-cache-type"),
                s("q8_0"),
                s("--ngram"),
                s("--chat"),
                s("--workload"),
                s("code_edit"),
                s("--max-tokens"),
                s("32"),
                s("--reps"),
                s("2"),
            ],
        ),
        (
            format!("{r}_32b_b5400_draft05b"),
            m.join("Qwen2.5-32B-Instruct-Q4_K_M.gguf"),
            vec![
                s("--draft-model"),
                draft_q25,
                s("--mode"),
                format!("{r}_32b_b5400_draft05b"),
                s("--vram-budget-mb"),
                s("5400"),
                s("--kv-cache-type"),
                s("q8_0"),
                s("--ngram"),
                s("--reps"),
                s("2"),
            ],
        ),
    ];

    if let Some(mtp) = mtp_model {
        cases.push((
            format!("{r}_mtp_self_spec"),
            mtp,
            vec![
                s("--mode"),
                format!("{r}_mtp_self_spec"),
                s("--vram-budget-mb"),
                s("auto"),
                s("--kv-cache-type"),
                s("q8_0"),
                s("--chat"),
                s("--warmup"),
                s("--reps"),
                s("2"),
            ],
        ));
    }

    if let Some(hybrid) = hybrid_model {
        cases.push((
            format!("{r}_hybrid_rs_rollback"),
            hybrid,
            vec![
                s("--mode"),
                format!("{r}_hybrid_rs_rollback"),
                s("--vram-budget-mb"),
                s("auto"),
                s("--kv-cache-type"),
                s("q8_0"),
                s("--ngram"),
                s("--chat"),
                s("--warmup"),
                s("--reps"),
                s("2"),
            ],
        ));
    }

    apply_round_overrides(
        &mut cases,
        allow_dirty_swap,
        max_zram_phys_mib,
        max_disk_swap_mib,
    );

    let mut completed = 0usize;
    for (name, model, extra) in &cases {
        if !model.is_file() {
            println!("SKIP {name}: missing model {}", model.display());
            continue;
        }
        if let Some(pos) = extra.iter().position(|a| a == "--draft-model")
            && let Some(draft) = extra.get(pos + 1)
            && !Path::new(draft).is_file()
        {
            println!("SKIP {name}: missing draft model {draft}");
            continue;
        }
        run_case(&bench_bin, &out_dir, name, model, extra, cooldown_s)?;
        completed += 1;
    }

    if completed == 0 {
        return Err(format!(
            "no benchmark cases ran (verify GGUF files exist under {})",
            m.display()
        ));
    }

    if let Some(base_dir) = baseline {
        println!(
            "\n==> Running regression check against {} ...",
            base_dir.display()
        );
        run_check_regressions(
            &base_dir,
            &out_dir,
            Some(&out_dir),
            &RegressionThresholds::default(),
        )?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_mode_strips_round_prefix() {
        assert_eq!(
            canonical_mode("r12_olmoe_r0_sparse_cached"),
            "olmoe_r0_sparse_cached"
        );
        assert_eq!(canonical_mode("r9_14b_auto"), "14b_auto");
        assert_eq!(canonical_mode("baseline_mode"), "baseline_mode");
    }

    #[test]
    fn parses_meminfo_and_zram_mm_stat() {
        let meminfo = "MemTotal: 7658712 kB\nMemAvailable: 5836800 kB\nSwapTotal: 52246260 kB\nSwapFree: 52049652 kB\n";
        let (avail, swap) = parse_meminfo_mib(meminfo);
        assert!((avail.unwrap() - 5700.0).abs() < 1.0);
        assert!((swap.unwrap() - 192.0).abs() < 1.0);

        let mm = "201850880 16567296 55889920 0 55889920 12 0 1234 5678\n";
        assert_eq!(parse_zram_mm_stat(mm), Some((201_850_880, 55_889_920)));
        assert_eq!(parse_zram_mm_stat("bad"), None);
    }

    #[test]
    fn parses_bench_json_and_detects_regressions_and_log_errors() {
        let sample = r#"[
          {
            "model": "OLMoE.gguf",
            "mode": "r12_olmoe",
            "workload": "code_edit",
            "decode_tok_per_s": 15.1,
            "ttft_s": 1.02,
            "peak_rss_mib": 3300.0,
            "swap_delta_mib": 0.0,
            "joules_per_tok": 1.15,
            "using_gpu": true,
            "backend_name": "CUDA0"
          }
        ]"#;
        let recs = parse_bench_json_array(sample).unwrap();
        assert_eq!(recs.len(), 1);
        assert_eq!(recs[0].model, "OLMoE.gguf");
        assert_eq!(recs[0].mode, "olmoe");
        assert_eq!(recs[0].decode_tok_per_s, Some(15.1));
        assert_eq!(recs[0].using_gpu, Some(true));

        // Truncated or malformed JSON is rejected instead of returning partial records.
        assert!(parse_bench_json_array(r#"[{"model":"a"}, {"model":"b""#).is_err());
        assert!(parse_bench_json_array(r#"{"model":"a"}"#).is_err());

        let key = ("OLMoE.gguf".into(), "olmoe".into(), "code_edit".into());
        let mut bad = recs[0].clone();
        bad.swap_delta_mib = Some(128.0);
        let (_row, _warns, fails) =
            check_pair(&key, Some(&recs[0]), &bad, &RegressionThresholds::default());
        assert_eq!(fails.len(), 1);
        assert!(fails[0].contains("swap delta"));

        // Waived runs with unavailable swap delta emit an explicit warning instead of silently passing as 0.0.
        let mut waived = recs[0].clone();
        waived.swap_delta_mib = None;
        waived.dirty_swap_override = Some(true);
        let (_w_row, w_warns, w_fails) = check_pair(
            &key,
            Some(&recs[0]),
            &waived,
            &RegressionThresholds::default(),
        );
        assert!(w_fails.is_empty());
        assert_eq!(w_warns.len(), 1);
        assert!(w_warns[0].contains("swap delta unavailable"));

        // Common swap and CPU-fallback checks also apply to multi-turn records.
        let mt_key = (
            "Qwen14B.gguf".into(),
            "14b_auto".into(),
            "multi_turn_prefix_reuse".into(),
        );
        let mut mt_bad = recs[0].clone();
        mt_bad.workload = "multi_turn_prefix_reuse".into();
        mt_bad.swap_delta_mib = Some(64.0);
        mt_bad.using_gpu = Some(true);
        mt_bad.backend_name = Some("CPU".into());
        let (_mt_row, _mt_warns, mt_fails) =
            check_pair(&mt_key, None, &mt_bad, &RegressionThresholds::default());
        assert_eq!(mt_fails.len(), 2);

        assert_eq!(
            extract_graph_splits("sched_reserve: graph: nodes = 10, splits = 6"),
            vec![6]
        );
        assert!(has_nvme_timeout("kernel: nvme0: I/O tag 12 timeout"));
        assert!(!has_nvme_timeout("normal log line"));

        // #1562: JSON unicode and standard escapes decode before constructing record keys.
        let escaped = r#"[{"model":"OLMoE.gguf","mode":"r12_olmoe","workload":"open_\u0065nded","decode_tok_per_s":15.1,"ttft_s":1.02}]"#;
        let esc_recs = parse_bench_json_array(escaped).unwrap();
        assert_eq!(esc_recs[0].workload, "open_ended");

        // #1563: Non-finite numbers (e.g. 1e400 -> inf) are rejected.
        let inf_json = r#"[{"model":"OLMoE.gguf","mode":"r12_olmoe","workload":"code_edit","decode_tok_per_s":1e400,"ttft_s":1.0}]"#;
        assert!(parse_bench_json_array(inf_json).is_err());

        // #1564: Incomplete records without required identities or metrics are rejected.
        assert!(parse_bench_json_array(r#"[{}]"#).is_err());
        assert!(
            parse_bench_json_array(
                r#"[{"model":"OLMoE.gguf","mode":"r12_olmoe","workload":"code_edit"}]"#
            )
            .is_err()
        );
        assert!(
            parse_bench_json_array(
                r#"[{"model":"Qwen.gguf","mode":"r12","workload":"multi_turn_prefix_reuse"}]"#
            )
            .is_err()
        );

        // #1566: Multi-turn turn2_ttft_s regression triggers a warning.
        let mut mt_base = recs[0].clone();
        mt_base.workload = "multi_turn_prefix_reuse".into();
        mt_base.turn2_ttft_s = Some(1.0);
        let mut mt_slow = mt_base.clone();
        mt_slow.turn2_ttft_s = Some(10.0);
        let (_row, mt_slow_warns, mt_slow_fails) = check_pair(
            &mt_key,
            Some(&mt_base),
            &mt_slow,
            &RegressionThresholds::default(),
        );
        assert!(mt_slow_fails.is_empty());
        assert_eq!(mt_slow_warns.len(), 1);
        assert!(mt_slow_warns[0].contains("turn2 TTFT rose"));
    }

    #[test]
    fn regression_runner_rejects_empty_baseline_invalid_files_and_bad_logs_dir() {
        let base_ts = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let tmp = std::env::temp_dir().join(format!("xtask_bench_test_{base_ts}"));
        let base_dir = tmp.join("base");
        let cand_dir = tmp.join("cand");
        fs::create_dir_all(&base_dir).unwrap();
        fs::create_dir_all(&cand_dir).unwrap();

        let valid_json = r#"[{"model":"OLMoE.gguf","mode":"r12","workload":"code_edit","decode_tok_per_s":15.0,"ttft_s":1.0}]"#;
        fs::write(cand_dir.join("ok.json"), valid_json).unwrap();

        // #1567: Empty baseline is rejected.
        let err =
            run_check_regressions(&base_dir, &cand_dir, None, &RegressionThresholds::default())
                .unwrap_err();
        assert!(err.contains("no benchmark JSON records found in baseline"));

        // #1568: Invalid explicit --logs-dir is rejected.
        fs::write(base_dir.join("ok.json"), valid_json).unwrap();
        let missing_logs = tmp.join("does_not_exist");
        let err_logs = run_check_regressions(
            &base_dir,
            &cand_dir,
            Some(&missing_logs),
            &RegressionThresholds::default(),
        )
        .unwrap_err();
        assert!(err_logs.contains("--logs-dir"));

        // #1565: Empty or non-array JSON file in candidate is rejected instead of skipped.
        fs::write(cand_dir.join("empty.json"), "").unwrap();
        assert!(
            run_check_regressions(&base_dir, &cand_dir, None, &RegressionThresholds::default(),)
                .is_err()
        );
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn apply_round_overrides_forwards_swap_policy_and_allow_dirty_swap() {
        let mut cases = vec![(
            "r12_olmoe".to_string(),
            PathBuf::from("OLMoE.gguf"),
            vec!["--mode".to_string(), "r12_olmoe".to_string()],
        )];
        apply_round_overrides(&mut cases, false, 256.0, 64.0);
        assert!(!cases[0].2.iter().any(|a| a == "--allow-dirty-swap"));
        assert!(cases[0].2.iter().any(|a| a == "--max-zram-phys-mib"));
        assert!(cases[0].2.iter().any(|a| a == "--max-disk-swap-mib"));

        apply_round_overrides(&mut cases, true, 256.0, 64.0);
        assert_eq!(
            cases[0]
                .2
                .iter()
                .filter(|a| *a == "--allow-dirty-swap")
                .count(),
            1
        );
        // Idempotent when called again.
        apply_round_overrides(&mut cases, true, 256.0, 64.0);
        assert_eq!(
            cases[0]
                .2
                .iter()
                .filter(|a| *a == "--allow-dirty-swap")
                .count(),
            1
        );
    }

    #[test]
    fn parses_paired_graph_splits_retains_duplicates_and_warns_missing_metrics() {
        assert_eq!(
            extract_graph_splits(
                "sched_reserve: graph (pp bs=512, tg bs=1): 128 MiB, splits = 2 / 6, done"
            ),
            vec![2, 6]
        );
        assert_eq!(
            extract_graph_splits("sched_reserve: graph: splits = 5"),
            vec![5]
        );

        let key = (
            "OLMoE.gguf".to_string(),
            "r12".to_string(),
            "code_edit".to_string(),
        );
        let base_rec = BenchRecord {
            model: "OLMoE.gguf".to_string(),
            mode: "r12".to_string(),
            workload: "code_edit".to_string(),
            decode_tok_per_s: Some(15.0),
            ttft_s: Some(1.0),
            turn2_ttft_s: None,
            ttft_speedup_x: None,
            peak_rss_mib: Some(4096.0),
            joules_per_tok: None,
            swap_delta_mib: Some(0.0),
            dirty_swap_override: None,
            using_gpu: None,
            backend_name: None,
        };
        let missing_metric_cand = BenchRecord {
            decode_tok_per_s: None,
            ..base_rec.clone()
        };
        let (_row, warns, _fails) = check_pair(
            &key,
            Some(&base_rec),
            &missing_metric_cand,
            &RegressionThresholds::default(),
        );
        assert!(
            warns.iter().any(|w| w.contains("missing decode_tok_per_s")),
            "{warns:?}"
        );

        let base_ts = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let tmp = std::env::temp_dir().join(format!("xtask_bench_dup_{base_ts}"));
        let base_dir = tmp.join("base");
        let cand_dir = tmp.join("cand");
        fs::create_dir_all(&base_dir).unwrap();
        fs::create_dir_all(&cand_dir).unwrap();

        fs::write(
            base_dir.join("base.json"),
            r#"[{"model":"OLMoE.gguf","mode":"r12","workload":"code_edit","decode_tok_per_s":15.0,"ttft_s":1.0}]"#,
        )
        .unwrap();
        fs::write(
            cand_dir.join("cand.json"),
            r#"[
                {"model":"OLMoE.gguf","mode":"r12","workload":"code_edit","decode_tok_per_s":15.0,"ttft_s":1.0,"swap_delta_mib":128.0},
                {"model":"OLMoE.gguf","mode":"r12","workload":"code_edit","decode_tok_per_s":15.0,"ttft_s":1.0,"swap_delta_mib":0.0}
            ]"#,
        )
        .unwrap();

        let err =
            run_check_regressions(&base_dir, &cand_dir, None, &RegressionThresholds::default())
                .unwrap_err();
        assert!(err.contains("1 failure"), "{err}");
        let _ = fs::remove_dir_all(&tmp);
    }
}
