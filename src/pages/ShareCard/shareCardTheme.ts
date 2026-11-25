import { DEFAULT_THEME_PRESET, isThemePresetKey, type ThemePresetKey } from "@/theme";

/** Embedded cards use a stable brand preset unless the host selects one. */
export function shareCardTheme(raw: string | null, embedded: boolean, saved: ThemePresetKey): ThemePresetKey {
  if (isThemePresetKey(raw)) return raw;
  return embedded ? DEFAULT_THEME_PRESET : saved;
}
