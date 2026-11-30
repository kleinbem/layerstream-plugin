#!/usr/bin/env python3
"""Drop-in in-process OpenAI streaming chat demo (zero HTTP server needed).

Usage:
    python3 examples/openai_dropin.py
    python3 examples/openai_dropin.py --model Qwen/Qwen2.5-14B-Instruct --draft-model Qwen/Qwen2.5-0.5B-Instruct
"""

import argparse

from layerstream.openai import OpenAI


def main() -> None:
    parser = argparse.ArgumentParser(description="layerstream in-process OpenAI streaming demo")
    parser.add_argument("--model", default="Qwen/Qwen2.5-0.5B-Instruct")
    parser.add_argument("--draft-model", default=None)
    parser.add_argument("--max-tokens", type=int, default=128)
    parser.add_argument(
        "--prompt",
        default="Summarize how ping-pong GPU layer streaming works in 2 sentences.",
    )
    args = parser.parse_args()

    with OpenAI(args.model, draft_model=args.draft_model, isolated_worker=True) as client:
        stream = client.chat.completions.create(
            messages=[{"role": "user", "content": args.prompt}],
            max_tokens=args.max_tokens,
            temperature=0.0,
            stream=True,
        )
        for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                print(delta, end="", flush=True)
        print()


if __name__ == "__main__":
    main()
