#!/usr/bin/env node
/**
 * Structured JSON output demo using the in-process OpenAI client + native GBNF grammar.
 *
 * Usage:
 *   node examples/structured-json.mjs
 *   LAYERSTREAM_MODEL=Qwen/Qwen2.5-14B-Instruct node examples/structured-json.mjs
 */

import { OpenAI } from "../index.js";

const modelSpec = process.env.LAYERSTREAM_MODEL ?? "Qwen/Qwen2.5-0.5B-Instruct";
const client = new OpenAI(modelSpec, { isolatedWorker: true });

try {
  const resp = await client.chat.completions.parse({
    messages: [
      {
        role: "user",
        content: "Recommend Q4_K_M for an 8 GB NVIDIA Jetson Orin Nano and summarize why.",
      },
    ],
    temperature: 0,
    max_tokens: 160,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "edge_recommendation",
        strict: true,
        schema: {
          type: "object",
          properties: {
            quant: { type: "string" },
            fitsEdgeGpu: { type: "boolean" },
            summary: { type: "string" },
          },
          required: ["quant", "fitsEdgeGpu", "summary"],
          additionalProperties: false,
        },
      },
    },
  });

  console.log(JSON.stringify(resp.choices[0].message.parsed, null, 2));
} finally {
  await client.close();
}
