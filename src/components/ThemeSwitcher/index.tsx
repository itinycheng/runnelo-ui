import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";

import { useThemeStore } from "@/stores/themeStore";
import { APP_APPEARANCE } from "@/theme";

function toggleAppearance() {
  const { appearance, setAppearance } = useThemeStore.getState();
  setAppearance(appearance === APP_APPEARANCE.DARK ? APP_APPEARANCE.LIGHT : APP_APPEARANCE.DARK);
}

function handleThemeClick() {
  if (
    typeof document.startViewTransition !== "function" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    toggleAppearance();
    return;
  }

  document.startViewTransition(() => {
    flushSync(toggleAppearance);
  });
}

export default function ThemeSwitcher() {
  const { t } = useTranslation();
  const appearance = useThemeStore((state) => state.appearance);

  const nextAppearance = appearance === APP_APPEARANCE.DARK ? APP_APPEARANCE.LIGHT : APP_APPEARANCE.DARK;
  const label = t(nextAppearance === APP_APPEARANCE.LIGHT ? "theme.switchToLight" : "theme.switchToDark");

  return (
    <Button
      type="text"
      shape="circle"
      icon={nextAppearance === APP_APPEARANCE.LIGHT ? <SunOutlined aria-hidden /> : <MoonOutlined aria-hidden />}
      title={label}
      aria-label={label}
      onClick={handleThemeClick}
    />
  );
}
