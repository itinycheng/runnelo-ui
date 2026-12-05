import { useMatch } from "react-router-dom";
import { studioDarkThemes } from "@/theme";
import { useThemeStore } from "@/stores/themeStore";

export function useDarkPreviewRoute() {
  const studioRoute = useMatch("/studio/*");
  const dashboardRoute = useMatch("/dashboard");
  return Boolean(studioRoute || dashboardRoute);
}

export function useDarkPreview() {
  const previewRoute = useDarkPreviewRoute();
  const appearance = useThemeStore((state) => state.studioAppearance);
  return previewRoute && appearance !== "light" ? studioDarkThemes[appearance] : undefined;
}
