import type { MeshPluginUiAppearance } from "../host-contract";

/**
 * Bind LayerStream custom properties directly to Mesh-LLM's live root CSS tokens
 * (falling back to the mount-time snapshot) so Dark/Light, Accent, and Density
 * changes in the host console apply immediately without remounting.
 */
export function themeStyleVars(appearance: MeshPluginUiAppearance): string {
  const t = appearance.tokens;
  const vars: Record<string, string> = {
    "--ls-bg": `var(--color-background, ${t.background || "#0f1115"})`,
    "--ls-fg": `var(--color-foreground, ${t.foreground || "#eef2f6"})`,
    "--ls-muted": "var(--color-muted-foreground, var(--color-fg-dim, #94a3b8))",
    "--ls-panel": `var(--color-panel, ${t.panel || "rgba(255,255,255,0.04)"})`,
    "--ls-panel-strong": `var(--color-panel-strong, ${t.panelStrong || "rgba(255,255,255,0.07)"})`,
    "--ls-border": `var(--color-border, ${t.border || "rgba(255,255,255,0.14)"})`,
    "--ls-border-soft": `var(--color-border-soft, ${t.borderSoft || "rgba(255,255,255,0.08)"})`,
    "--ls-accent": `var(--color-accent, ${t.accent || "#3b82f6"})`,
    "--ls-accent-ink": `var(--color-accent-ink, ${t.accentInk || "#ffffff"})`,
    "--ls-good": `var(--color-good, ${t.good || "#22c55e"})`,
    "--ls-warn": `var(--color-warn, ${t.warn || "#f59e0b"})`,
    "--ls-bad": `var(--color-bad, ${t.bad || "#ef4444"})`,
    "--ls-radius": `var(--radius, ${t.radius || "8px"})`,
    "--ls-radius-lg": `var(--radius-lg, ${t.radiusLarge || "12px"})`,
  };
  return Object.entries(vars)
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ");
}
