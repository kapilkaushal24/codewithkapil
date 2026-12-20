import type { Settings } from "./types";

/** The Google Analytics ID from Settings, or null when it is empty or not a real ID. */
export const gaId = (s: Settings) => /\bG-[A-Z0-9]{6,14}\b/.exec((s.gaId ?? "").toUpperCase())?.[0] ?? null;
