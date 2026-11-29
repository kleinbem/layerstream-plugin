#!/usr/bin/env python3
"""Rebuild the normalized Hugging Face dataset (Parquet/JSON/JSONL) from
benchmarks/results/ and sync both the HF Dataset and interactive HF Space.

Usage:
    # Preview what would be rebuilt & synced:
    python3 benchmarks/sync_hf.py --dry-run

    # Rebuild and publish dataset + interactive Space:
    python3 benchmarks/sync_hf.py \
        --dataset-repo kleinbem/layerstream-orin-nano-benchmarks \
        --space-repo kleinbem/layerstream-benchmarks
"""

import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPRO_SCRIPTS = (
    "bench_llama_cpp.py",
    "bench_accelerate.py",
    "bench_airllm.py",
    "bench_colibri.py",
    "export_hf_dataset.py",
)


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    ap = argparse.ArgumentParser(description="Rebuild & sync LayerStream HF Dataset + Space")
    ap.add_argument(
        "--results-dir",
        type=Path,
        default=repo_root / "benchmarks/results",
    )
    ap.add_argument(
        "--dataset-dir",
        type=Path,
        default=repo_root / "benchmarks/hf-dataset",
    )
    ap.add_argument(
        "--space-dir",
        type=Path,
        default=repo_root / "benchmarks/hf-space",
    )
    ap.add_argument(
        "--dataset-repo",
        default="kleinbem/layerstream-orin-nano-benchmarks",
    )
    ap.add_argument(
        "--space-repo",
        default="kleinbem/layerstream-benchmarks",
    )
    ap.add_argument(
        "--space-sdk",
        choices=("gradio", "static"),
        default="gradio",
        help="Space SDK to deploy: 'gradio' (cpu-basic $0/hr + live MCP server, requires HF PRO) or 'static'",
    )
    ap.add_argument("--skip-space", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--message", default="Sync updated LayerStream multi-hardware benchmarks")
    args = ap.parse_args()

    export_script = repo_root / "benchmarks/export_hf_dataset.py"
    subprocess.run(  # noqa: S603 — explicit argv list invoking repo-local export script
        [
            sys.executable,
            str(export_script),
            "--results-dir",
            str(args.results_dir),
            "--out-dir",
            str(args.dataset_dir),
        ],
        check=True,
    )

    if args.dry_run:
        print(f"[dry-run] Would upload {args.dataset_dir} + scripts/ -> {args.dataset_repo}")
        if not args.skip_space:
            print(f"[dry-run] Would upload {args.space_dir} + benchmarks.json -> {args.space_repo}")
        return

    from huggingface_hub import HfApi

    api = HfApi()

    with tempfile.TemporaryDirectory() as tmp:
        stage_ds = Path(tmp) / "dataset"
        shutil.copytree(args.dataset_dir, stage_ds)
        scripts_dir = stage_ds / "scripts"
        scripts_dir.mkdir(exist_ok=True)
        for name in REPRO_SCRIPTS:
            src = repo_root / "benchmarks" / name
            if src.is_file():
                shutil.copy2(src, scripts_dir / name)

        api.create_repo(
            repo_id=args.dataset_repo, repo_type="dataset", private=False, exist_ok=True
        )
        api.upload_folder(
            folder_path=str(stage_ds),
            repo_id=args.dataset_repo,
            repo_type="dataset",
            commit_message=args.message,
        )
        print(f"Synced dataset -> https://huggingface.co/datasets/{args.dataset_repo}")

        if not args.skip_space:
            stage_sp = Path(tmp) / "space"
            stage_sp.mkdir(parents=True, exist_ok=True)
            shutil.copy2(args.dataset_dir / "data/benchmarks.json", stage_sp / "benchmarks.json")

            if args.space_sdk == "gradio":
                shutil.copy2(repo_root / "benchmarks/mcp_server.py", stage_sp / "app.py")
                (stage_sp / "requirements.txt").write_text(
                    "gradio[mcp]>=5.29,<6\npandas>=2.2\nplotly>=5.24\nhuggingface_hub>=0.30\n",
                    encoding="utf-8",
                )
                shutil.copy2(args.space_dir / "README.md", stage_sp / "README.md")
                delete_patterns = ["index.html"]
            else:
                shutil.copytree(args.space_dir, stage_sp, dirs_exist_ok=True)
                readme_path = stage_sp / "README.md"
                readme_txt = readme_path.read_text(encoding="utf-8")
                readme_txt = readme_txt.replace("sdk: gradio\n", "sdk: static\n")
                readme_txt = "\n".join(
                    line
                    for line in readme_txt.splitlines()
                    if not line.startswith(("sdk_version:", "app_file:", "mcp_server:"))
                )
                readme_path.write_text(readme_txt + "\n", encoding="utf-8")
                delete_patterns = ["app.py", "requirements.txt"]

            api.create_repo(
                repo_id=args.space_repo,
                repo_type="space",
                space_sdk=args.space_sdk,
                private=False,
                exist_ok=True,
            )
            api.upload_folder(
                folder_path=str(stage_sp),
                repo_id=args.space_repo,
                repo_type="space",
                delete_patterns=delete_patterns,
                commit_message=args.message,
            )
            print(
                f"Synced Space ({args.space_sdk}) -> https://huggingface.co/spaces/{args.space_repo}"
            )


if __name__ == "__main__":
    main()
