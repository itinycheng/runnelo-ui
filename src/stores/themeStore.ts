import { create } from "zustand";

import { STORAGE_KEYS } from "@/constants/storage";
import { isStudioDarkPreset, type StudioAppearance } from "@/theme";

interface ThemeState {
  studioAppearance: StudioAppearance;
  setStudioAppearance: (appearance: StudioAppearance) => void;
}

function readStudioAppearance(): StudioAppearance {
  const stored = localStorage.getItem(STORAGE_KEYS.studioAppearance);
  return isStudioDarkPreset(stored) ? stored : "light";
}

export const useThemeStore = create<ThemeState>((set) => ({
  studioAppearance: readStudioAppearance(),
  setStudioAppearance: (studioAppearance) => {
    localStorage.setItem(STORAGE_KEYS.studioAppearance, studioAppearance);
    set({ studioAppearance });
  },
}));
