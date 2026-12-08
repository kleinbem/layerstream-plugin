#!/usr/bin/env node
/**
 * Hardware-aware Hugging Face GGUF advisor & preflight check (no weights downloaded).
 *
 * Usage:
 *   node examples/hardware-advisor.mjs [org/repo]
 */

import { recommend } from "../index.js";

const repo = process.argv[2] ?? "kleinbem/Qwen3-4B-Edge-GGUF";
const recs = await recommend(repo);

console.log(`Recommendations for ${repo}:`);
const ordered = [...recs.filter((r) => r.recommended), ...recs.filter((r) => !r.recommended)];
for (const r of ordered.slice(0, 5)) {
  const gib = (r.totalBytes / 1024 ** 3).toFixed(2);
  const status = r.recommended ? `${r.verdict} (recommended)` : r.verdict;
  console.log(
    `- ${r.quant.padEnd(8)} | ${gib} GiB | ${status} | est ${r.estTpsLow.toFixed(2)}–${r.estTpsHigh.toFixed(2)} tok/s | ${r.primaryFile}`,
  );
}
