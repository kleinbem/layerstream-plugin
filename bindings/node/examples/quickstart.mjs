#!/usr/bin/env node
/**
 * Minimal streaming chat demo for layerstream's native Node.js bindings.
 *
 * Usage:
 *   node examples/quickstart.mjs
 *   LAYERSTREAM_MODEL=/path/to/model.gguf node examples/quickstart.mjs
 */

import { AutoModel, probeGpuMemory } from "../index.js";

const modelSpec = process.env.LAYERSTREAM_MODEL ?? "Qwen/Qwen2.5-0.5B-Instruct";
const draftModel = process.env.LAYERSTREAM_DRAFT_MODEL;
const prompt =
  process.env.LAYERSTREAM_PROMPT ??
  "In 3 concise bullet points, explain why O_DIRECT helps NVMe layer streaming for LLMs.";

const mem = await probeGpuMemory(true);
if (mem) {
  const freeGib = (mem.freeBytes / 1024 ** 3).toFixed(1);
  const totalGib = (mem.totalBytes / 1024 ** 3).toFixed(1);
  console.log(`GPU memory: ${freeGib} GiB free / ${totalGib} GiB total`);
}

const t0 = performance.now();
const model = await AutoModel.fromPretrained(modelSpec, {
  draftModel,
  isolatedWorker: true,
});
try {
  const loadSec = ((performance.now() - t0) / 1000).toFixed(2);
  const stats = await model.stats();
  console.log(
    `Loaded in ${loadSec}s | ${stats.residentLayers}/${stats.nLayers} resident, ${stats.streamedLayers} streamed, gpu=${stats.usingGpu}\n`,
  );

  for await (const chunk of await model.chat([{ role: "user", content: prompt }], {
    stream: true,
    maxTokens: 128,
    temperature: 0,
  })) {
    process.stdout.write(chunk);
  }
  process.stdout.write("\n");
} finally {
  await model.unload();
}
