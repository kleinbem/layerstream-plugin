#!/usr/bin/env node
// Enforces UI design-token consistency across web-ui/src/**/*.svelte <style> blocks:
// - Zero literal colors (#hex, rgb/hsl/oklch/oklab) — use var(--ls-*) theme tokens
// - Strict 5-step type scale (0.78rem, 0.85rem, 0.9rem, 1rem, 1.25rem)
// - Single semantic bold weight (600)
// - Tokenized corner radii (var(--ls-radius), var(--ls-radius-lg), 999px)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ALLOWED_FONT_SIZES = new Set(["0.78rem", "0.85rem", "0.9rem", "1rem", "1.25rem"]);
const ALLOWED_FONT_WEIGHTS = new Set(["600"]);
const ALLOWED_RADII = new Set(["var(--ls-radius)", "var(--ls-radius-lg)", "999px"]);

const LITERAL_COLOR_RE =
  /(#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\s*\()/;

function walkSvelteFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSvelteFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".svelte")) {
      out.push(full);
    }
  }
  return out;
}

function stripCssComments(cssText) {
  return cssText.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\r\n]/g, " "));
}

function lineNumberAt(text, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

export function auditStyleBlock(filePath, cssText) {
  const violations = [];
  const stripped = stripCssComments(cssText);
  const lines = stripped.split(/\r?\n/);

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) return;
    if (LITERAL_COLOR_RE.test(line)) {
      violations.push(`${filePath}:${idx + 1}: literal color in component CSS (use var(--ls-*)): ${line}`);
    }
  });

  // Scan complete CSS declarations across line breaks so multiline values cannot bypass checks.
  const declRe = /(?:^|[{;])\s*(font-size|font-weight|border-radius)\s*:\s*([^;{}]+)/g;
  for (const match of stripped.matchAll(declRe)) {
    const prop = match[1];
    const val = match[2].replace(/\s+/g, " ").trim();
    const loc = `${filePath}:${lineNumberAt(stripped, match.index ?? 0)}`;
    if (prop === "font-size" && !ALLOWED_FONT_SIZES.has(val)) {
      violations.push(
        `${loc}: font-size '${val}' is outside the allowed scale (${[...ALLOWED_FONT_SIZES].join(", ")})`,
      );
    } else if (prop === "font-weight" && !ALLOWED_FONT_WEIGHTS.has(val)) {
      violations.push(
        `${loc}: font-weight '${val}' must use the standard weight (${[...ALLOWED_FONT_WEIGHTS].join(", ")})`,
      );
    } else if (prop === "border-radius" && !ALLOWED_RADII.has(val)) {
      violations.push(
        `${loc}: border-radius '${val}' must use a theme token (${[...ALLOWED_RADII].join(", ")})`,
      );
    }
  }

  return violations;
}

const scriptPath = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(scriptPath)) {
  const srcRoot = path.resolve(path.dirname(scriptPath), "../src");
  const files = walkSvelteFiles(srcRoot).sort();
  const violations = [];

  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    const rel = path.relative(path.resolve(srcRoot, ".."), file);
    const styleBlocks = text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g);
    for (const match of styleBlocks) {
      violations.push(...auditStyleBlock(rel, match[1] ?? ""));
    }
  }

  if (violations.length > 0) {
    console.error(`UI token audit failed with ${violations.length} violation(s):`);
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }
  console.log(`UI token audit OK (${files.length} Svelte components)`);
}
