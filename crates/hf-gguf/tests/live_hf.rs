//! Live Hugging Face Hub integration tests for `hf-gguf`.
//!
//! These tests hit the real Hugging Face Hub (read-only metadata, Collection API,
//! and 256 KiB HTTP `Range` GGUF header probes — zero multi-GB downloads and
//! zero paid compute/inference charges). They benefit from Hugging Face PRO's
//! higher Hub API rate limits when `HF_TOKEN` is present.
//!
//! Run manually with:
//! ```bash
//! HF_ENDPOINT=https://huggingface.co cargo test -p hf-gguf --test live_hf -- --ignored --nocapture
//! ```

use hf_gguf::{
    HfSpec, fetch_hf_collection, inspect_remote_gguf, list_hf_gguf_candidates,
    recommend_candidates, select_auto_draft_repo,
};

const COLLECTION_SLUG: &str =
    "kleinbem/layerstream-edge-out-of-core-llm-benchmarks-6b00a3f994c2e1c552883a46";
const EDGE_GGUF_REPO: &str = "kleinbem/Qwen3-4B-Edge-GGUF";
const MOE_GGUF_REPO: &str = "bartowski/OLMoE-1B-7B-0924-Instruct-GGUF";

#[test]
#[ignore = "live Hugging Face Hub test; run with: cargo test -p hf-gguf --test live_hf -- --ignored"]
fn live_list_and_recommend_dense_gguf_candidates() {
    let candidates =
        list_hf_gguf_candidates(EDGE_GGUF_REPO, "main").expect("list kleinbem/Qwen3-4B-Edge-GGUF");
    assert!(
        !candidates.is_empty(),
        "expected at least one GGUF candidate in {EDGE_GGUF_REPO}"
    );
    assert!(
        candidates.iter().all(|c| c.total_bytes > 0),
        "all live HF candidates should report non-zero LFS/Xet sizes"
    );

    let recs = recommend_candidates(
        EDGE_GGUF_REPO,
        "main",
        &candidates,
        6 * 1024 * 1024 * 1024,
        1500.0,
        false,
    );
    assert!(
        !recs.is_empty(),
        "expected hardware-aware quant recommendations for 6 GiB budget"
    );
    let selected: Vec<_> = recs.iter().filter(|r| r.recommended).collect();
    assert_eq!(
        selected.len(),
        1,
        "expected exactly one recommended candidate, got {}",
        selected.len()
    );
    assert!(
        !selected[0].candidate.primary_file.is_empty(),
        "selected recommendation must have a primary filename"
    );
}

#[test]
#[ignore = "live Hugging Face Hub test; run with: cargo test -p hf-gguf --test live_hf -- --ignored"]
fn live_inspect_remote_gguf_dense_range_probe() {
    let candidates =
        list_hf_gguf_candidates(EDGE_GGUF_REPO, "main").expect("list kleinbem/Qwen3-4B-Edge-GGUF");
    let q4 = candidates
        .iter()
        .find(|c| c.quant == "Q4_K_M")
        .unwrap_or(&candidates[0]);
    let spec =
        HfSpec::parse(&format!("hf://{EDGE_GGUF_REPO}:{}", q4.primary_file)).expect("parse HfSpec");

    let meta = inspect_remote_gguf(&spec).expect("256 KiB HTTP Range GGUF header probe");
    assert_eq!(meta.gguf_version, 3);
    assert!(
        meta.architecture.contains("qwen"),
        "expected qwen architecture, got {}",
        meta.architecture
    );
    assert!(
        meta.block_count.unwrap_or(0) >= 24,
        "expected >=24 layers, got {:?}",
        meta.block_count
    );
    assert!(
        meta.context_length.unwrap_or(0) >= 8192,
        "expected >=8192 context length, got {:?}",
        meta.context_length
    );
    assert!(!meta.is_moe, "Qwen3-4B is dense, not MoE");
}

#[test]
#[ignore = "live Hugging Face Hub test; run with: cargo test -p hf-gguf --test live_hf -- --ignored"]
fn live_inspect_remote_gguf_moe_range_probe() {
    let candidates = list_hf_gguf_candidates(MOE_GGUF_REPO, "main")
        .expect("list OLMoE-1B-7B-0924-Instruct-GGUF");
    let q4 = candidates
        .iter()
        .find(|c| c.quant == "Q4_K_M")
        .unwrap_or(&candidates[0]);
    let spec = HfSpec::parse(&format!("hf://{MOE_GGUF_REPO}:{}", q4.primary_file))
        .expect("parse MoE HfSpec");

    let meta = inspect_remote_gguf(&spec).expect("HTTP Range GGUF header probe on MoE repo");
    assert!(
        meta.is_moe,
        "expected OLMoE to be detected as MoE: {meta:?}"
    );
    assert_eq!(meta.expert_count, Some(64));
    assert_eq!(meta.expert_used_count, Some(8));
    assert!(meta.summary_line().contains("MoE=64x (top-8)"));
}

#[test]
#[ignore = "live Hugging Face Hub test; run with: cargo test -p hf-gguf --test live_hf -- --ignored"]
fn live_fetch_layerstream_collection() {
    let collection = fetch_hf_collection(COLLECTION_SLUG).expect("fetch LayerStream HF collection");
    assert_eq!(collection.slug, COLLECTION_SLUG);
    assert!(
        collection.items.len() >= 5,
        "expected >=5 items in collection, got {}",
        collection.items.len()
    );
    assert!(
        collection
            .items
            .iter()
            .any(|it| it.item_type == "dataset"
                && it.id.contains("layerstream-orin-nano-benchmarks")),
        "collection should include the layerstream-orin-nano-benchmarks dataset"
    );
    assert!(
        collection
            .items
            .iter()
            .any(|it| it.item_type == "space" && it.id.contains("layerstream-benchmarks")),
        "collection should include the layerstream-benchmarks Space"
    );
}

#[test]
#[ignore = "live Hugging Face Hub test; run with: cargo test -p hf-gguf --test live_hf -- --ignored"]
fn live_auto_draft_repo_is_reachable() {
    let draft_repo = select_auto_draft_repo("qwen2", "Qwen2.5-14B-Instruct-Q4_K_M.gguf")
        .expect("auto draft repo for qwen2");
    let candidates =
        list_hf_gguf_candidates(draft_repo, "main").expect("list auto-selected draft repo");
    assert!(
        !candidates.is_empty(),
        "auto-selected draft repo {draft_repo} must publish GGUF files"
    );
}
