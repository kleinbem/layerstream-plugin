export type UiViewMode = "simple" | "advanced";

export const UI_MODE_STORAGE_KEY = "layerstream.ui.viewMode";

export function loadUiViewMode(): UiViewMode {
  try {
    if (typeof window === "undefined" || !window.localStorage) return "simple";
    return window.localStorage.getItem(UI_MODE_STORAGE_KEY) === "advanced" ? "advanced" : "simple";
  } catch {
    return "simple";
  }
}

export function saveUiViewMode(mode: UiViewMode): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(UI_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / private mode failures.
  }
}
