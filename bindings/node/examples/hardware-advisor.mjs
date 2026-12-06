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
for (const r of recs.slice(0, 5)) {
  const gib = (r.totalBytes / 1024 ** 3).toFixed(2);
  console.log(
    `- ${r.quant.padEnd(8)} | ${gib} GiB | ${r.fitMode} | est ${r.estDecodeTokPerS.toFixed(2)} tok/s | ${r.primaryFile}`,
  );
}
