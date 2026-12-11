import { useMatch } from "react-router-dom";

import { useThemeStore } from "@/stores/themeStore";
import { studioDarkThemes } from "@/theme";

export function useDarkPreviewRoute() {
  const section = useMatch("/:section/*")?.params.section?.toLowerCase();
  return section === "dashboard" || section === "studio" || section === "runs" || section === "admin";
}

export function useDarkPreview() {
  const previewRoute = useDarkPreviewRoute();
  const appearance = useThemeStore((state) => state.studioAppearance);
  return previewRoute && appearance !== "light" ? studioDarkThemes[appearance] : undefined;
}
