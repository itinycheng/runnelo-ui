import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";

import { useThemeStore } from "@/stores/themeStore";

function toggleAppearance() {
  const { appearance, setAppearance } = useThemeStore.getState();
  setAppearance(appearance === "dark" ? "light" : "dark");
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

  const nextAppearance = appearance === "dark" ? "light" : "dark";
  const label = t(nextAppearance === "light" ? "theme.switchToLight" : "theme.switchToDark");

  return (
    <Button
      type="text"
      shape="circle"
      icon={nextAppearance === "light" ? <SunOutlined aria-hidden /> : <MoonOutlined aria-hidden />}
      title={label}
      aria-label={label}
      onClick={handleThemeClick}
    />
  );
}
