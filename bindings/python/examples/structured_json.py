#!/usr/bin/env python3
"""Structured JSON output demo using the in-process OpenAI client + native GBNF grammar.

Usage:
    python3 examples/structured_json.py
    python3 examples/structured_json.py --model Qwen/Qwen2.5-14B-Instruct
"""

import argparse
import json

from layerstream.openai import OpenAI


def main() -> None:
    parser = argparse.ArgumentParser(description="layerstream Python structured JSON demo")
    parser.add_argument("--model", default="Qwen/Qwen2.5-0.5B-Instruct")
    parser.add_argument("--max-tokens", type=int, default=160)
    args = parser.parse_args()

    schema = {
        "type": "object",
        "properties": {
            "quant": {"type": "string"},
            "fits_edge_gpu": {"type": "boolean"},
            "summary": {"type": "string"},
        },
        "required": ["quant", "fits_edge_gpu", "summary"],
        "additionalProperties": False,
    }

    with OpenAI(args.model, isolated_worker=True) as client:
        resp = client.chat.completions.create(
            messages=[
                {
                    "role": "user",
                    "content": "Recommend Q4_K_M for an 8 GB NVIDIA Jetson Orin Nano and summarize why.",
                }
            ],
            temperature=0.0,
            max_tokens=args.max_tokens,
            response_format={
                "type": "json_schema",
                "json_schema": {"name": "edge_recommendation", "strict": True, "schema": schema},
            },
        )
        content = resp.choices[0].message.content
        if not content:
            raise SystemExit("Model returned empty content (increase --max-tokens).")
        print(json.dumps(json.loads(content), indent=2))


if __name__ == "__main__":
    main()
