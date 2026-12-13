import { create } from "zustand";

import { STORAGE_KEYS } from "@/constants/storage";
import { APP_APPEARANCE, type AppAppearance } from "@/theme";

interface ThemeState {
  appearance: AppAppearance;
  setAppearance: (appearance: AppAppearance) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  appearance:
    localStorage.getItem(STORAGE_KEYS.theme) === APP_APPEARANCE.DARK ? APP_APPEARANCE.DARK : APP_APPEARANCE.LIGHT,
  setAppearance: (appearance) => {
    localStorage.setItem(STORAGE_KEYS.theme, appearance);
    set({ appearance });
  },
}));
