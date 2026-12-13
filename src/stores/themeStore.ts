import { create } from "zustand";

import { STORAGE_KEYS } from "@/constants/storage";
import type { AppAppearance } from "@/theme";

interface ThemeState {
  appearance: AppAppearance;
  setAppearance: (appearance: AppAppearance) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  appearance: localStorage.getItem(STORAGE_KEYS.theme) === "dark" ? "dark" : "light",
  setAppearance: (appearance) => {
    localStorage.setItem(STORAGE_KEYS.theme, appearance);
    set({ appearance });
  },
}));
