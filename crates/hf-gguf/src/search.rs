//! Read-only Hugging Face Hub GGUF repository search (`search_hf`).
//!
//! Strictly targets `https://huggingface.co/api/models` with `filter=gguf`, bounded
//! timeouts, bounded response size, and zero credential forwarding.

use std::io::Read;
use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::{DEFAULT_HF_ENDPOINT, HfError, Result, encode_url_path_component};

const MAX_RESPONSE_BYTES: usize = 1024 * 1024;
const DEFAULT_SEARCH_TIMEOUT_SECS: u64 = 8;
const MAX_SEARCH_RESULTS: usize = 15;

/// Compact public Hugging Face Hub GGUF search result row.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct HfSearchItem {
    /// Repository identifier (`org/name`).
    pub id: String,
    /// Total downloads reported by the Hub.
    pub downloads: u64,
    /// Total likes reported by the Hub.
    pub likes: u64,
    /// Optional primary task tag (e.g. `text-generation`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pipeline_tag: Option<String>,
    /// Whether the repository requires license acceptance / gating.
    pub gated: bool,
    /// Public web URL on `huggingface.co`.
    pub url: String,
}

#[derive(Debug, Deserialize)]
struct RawHfEntry {
    id: Option<String>,
    #[serde(default)]
    downloads: u64,
    #[serde(default)]
    likes: u64,
    #[serde(default)]
    pipeline_tag: Option<String>,
    #[serde(default)]
    gated: serde_json::Value,
}

fn build_gguf_search_url(endpoint: &str, query: &str, limit: usize) -> String {
    let encoded = encode_url_path_component(query.trim());
    let capped = limit.clamp(1, MAX_SEARCH_RESULTS);
    format!(
        "{}/api/models?search={encoded}&filter=gguf&sort=downloads&direction=-1&limit={capped}",
        endpoint.trim_end_matches('/')
    )
}

fn parse_hf_search_entries(raw: &[u8]) -> Result<Vec<HfSearchItem>> {
    let entries: Vec<RawHfEntry> = serde_json::from_slice(raw).map_err(|source| HfError::Json {
        context: "failed to parse Hugging Face search response".to_string(),
        source,
    })?;
    let mut items = Vec::with_capacity(entries.len());
    for entry in entries {
        let Some(id) = entry
            .id
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
        else {
            continue;
        };
        let gated = match &entry.gated {
            serde_json::Value::Bool(b) => *b,
            serde_json::Value::String(s) => !s.is_empty() && !s.eq_ignore_ascii_case("false"),
            _ => false,
        };
        items.push(HfSearchItem {
            url: format!("{DEFAULT_HF_ENDPOINT}/{id}"),
            id,
            downloads: entry.downloads,
            likes: entry.likes,
            pipeline_tag: entry.pipeline_tag.filter(|s| !s.trim().is_empty()),
            gated,
        });
    }
    Ok(items)
}

/// Queries public Hugging Face Hub GGUF model repositories without forwarding credentials.
///
/// # Errors
///
/// Returns [`HfError::InvalidSpec`] if `query` is blank, [`HfError::Http`] on transport,
/// non-2xx, or >1 MiB response-size errors, or [`HfError::Json`] if the Hub response is malformed.
pub fn search_hf_gguf_repos(query: &str, limit: usize) -> Result<Vec<HfSearchItem>> {
    search_hf_gguf_repos_at(DEFAULT_HF_ENDPOINT, query, limit)
}

/// Same as [`search_hf_gguf_repos`] against a caller-specified Hub base URL (for tests).
pub(crate) fn search_hf_gguf_repos_at(
    endpoint: &str,
    query: &str,
    limit: usize,
) -> Result<Vec<HfSearchItem>> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Err(HfError::InvalidSpec(
            "search query must not be empty".to_string(),
        ));
    }
    let url = build_gguf_search_url(endpoint, trimmed, limit);
    let agent = ureq::Agent::config_builder()
        .tls_config(crate::ring_tls_config())
        .redirect_auth_headers(ureq::config::RedirectAuthHeaders::Never)
        .timeout_connect(Some(Duration::from_secs(DEFAULT_SEARCH_TIMEOUT_SECS)))
        .timeout_recv_response(Some(Duration::from_secs(DEFAULT_SEARCH_TIMEOUT_SECS)))
        .timeout_recv_body(Some(Duration::from_secs(DEFAULT_SEARCH_TIMEOUT_SECS)))
        .http_status_as_error(false)
        .build()
        .new_agent();

    let mut resp = agent
        .get(&url)
        .header("User-Agent", "layerstream-plugin")
        .call()
        .map_err(|e| HfError::Http(format!("Hugging Face Hub search failed: {e}")))?;

    let status = resp.status().as_u16();
    if !(200..300).contains(&status) {
        return Err(HfError::Http(format!(
            "Hugging Face Hub returned HTTP {status}"
        )));
    }

    let mut raw = Vec::new();
    resp.body_mut()
        .as_reader()
        .take((MAX_RESPONSE_BYTES + 1) as u64)
        .read_to_end(&mut raw)
        .map_err(|e| HfError::Http(format!("failed reading Hugging Face Hub response: {e}")))?;
    if raw.len() > MAX_RESPONSE_BYTES {
        return Err(HfError::Http(
            "Hugging Face Hub response exceeded 1 MiB limit".to_string(),
        ));
    }

    parse_hf_search_entries(&raw)
}

#[cfg(test)]
mod tests {
    use std::io::{Read, Write};
    use std::net::TcpListener;

    use super::*;

    #[test]
    fn url_builder_encodes_query_adds_gguf_filter_and_clamps_limit() {
        let url = build_gguf_search_url("https://huggingface.co/", "Qwen 3/30B", 50);
        assert!(
            url.starts_with("https://huggingface.co/api/models?search=Qwen%203%2F30B&filter=gguf"),
            "{url}"
        );
        assert!(url.ends_with("&limit=15"), "{url}");

        let min_url = build_gguf_search_url("https://huggingface.co", "llama", 0);
        assert!(min_url.ends_with("&limit=1"), "{min_url}");
    }

    #[test]
    fn parse_entries_handles_bool_and_string_gated_and_skips_blank_ids() {
        let raw = r#"[
          {"id":"unsloth/Qwen3-30B-A3B-GGUF","downloads":250000,"likes":900,"pipeline_tag":"text-generation","gated":false},
          {"id":"meta-llama/Llama-3.3-70B-GGUF","downloads":120000,"likes":400,"pipeline_tag":"text-generation","gated":"manual"},
          {"id":"   ","downloads":1,"likes":0}
        ]"#;
        let items = parse_hf_search_entries(raw.as_bytes()).expect("parse entries");
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].id, "unsloth/Qwen3-30B-A3B-GGUF");
        assert!(!items[0].gated);
        assert_eq!(
            items[0].url,
            "https://huggingface.co/unsloth/Qwen3-30B-A3B-GGUF"
        );
        assert_eq!(items[1].id, "meta-llama/Llama-3.3-70B-GGUF");
        assert!(items[1].gated);
    }

    #[test]
    fn search_rejects_blank_query_and_parses_loopback_response() {
        assert!(search_hf_gguf_repos("   ", 8).is_err());

        let listener = TcpListener::bind("127.0.0.1:0").expect("bind loopback");
        let addr = listener.local_addr().expect("addr");
        let handle = std::thread::spawn(move || {
            for idx in 0..2 {
                let (mut stream, _) = listener.accept().expect("accept");
                let mut buf = [0u8; 1024];
                let _ = stream.read(&mut buf);
                let resp = if idx == 0 {
                    let body = r#"[{"id":"Qwen/Qwen2.5-14B-Instruct-GGUF","downloads":50000,"likes":320,"pipeline_tag":"text-generation","gated":false}]"#;
                    format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                        body.len()
                    )
                } else {
                    "HTTP/1.1 503 Service Unavailable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
                        .to_string()
                };
                stream.write_all(resp.as_bytes()).expect("write response");
            }
        });

        let endpoint = format!("http://{addr}");
        let items = search_hf_gguf_repos_at(&endpoint, "Qwen2.5", 10).expect("search ok");
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].id, "Qwen/Qwen2.5-14B-Instruct-GGUF");

        let err = search_hf_gguf_repos_at(&endpoint, "Qwen2.5", 10).expect_err("503 error");
        assert!(err.to_string().contains("HTTP 503"), "{err}");
        handle.join().expect("join");
    }

    #[test]
    fn search_reports_size_limit_cleanly_across_multibyte_utf8_boundary() {
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind loopback");
        let addr = listener.local_addr().expect("addr");
        let handle = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().expect("accept");
            let mut buf = [0u8; 1024];
            let _ = stream.read(&mut buf);
            // Place a 4-byte UTF-8 sequence straddling the 1 MiB + 1 byte boundary.
            let mut body = vec![b'a'; MAX_RESPONSE_BYTES - 1];
            body.extend_from_slice("🦀".as_bytes());
            let header = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                body.len()
            );
            stream.write_all(header.as_bytes()).expect("write header");
            stream.write_all(&body).expect("write body");
        });

        let endpoint = format!("http://{addr}");
        let err = search_hf_gguf_repos_at(&endpoint, "Qwen", 5).expect_err("exceeds 1 MiB");
        assert!(
            err.to_string().contains("exceeded 1 MiB limit"),
            "unexpected error: {err}"
        );
        handle.join().expect("join");
    }
}
