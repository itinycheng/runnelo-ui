import { BgColorsOutlined, CheckOutlined } from "@ant-design/icons";
import { Button, ConfigProvider, Dropdown, Flex, type MenuProps, Typography } from "antd";
import { useTranslation } from "react-i18next";

import { useDarkPreviewRoute } from "@/app/useDarkPreview";
import { useThemeStore } from "@/stores/themeStore";
import { appPalette, compactMenuTheme, isStudioDarkPreset, STUDIO_DARK_PRESETS, studioDarkThemes } from "@/theme";

function ThemeOption({ color, title, selected }: { color: string; title: string; selected: boolean }) {
  return (
    <Flex align="center" gap={8} style={{ minWidth: 180 }}>
      <span aria-hidden style={{ width: 10, height: 10, borderRadius: 3, background: color, flexShrink: 0 }} />
      <Typography.Text style={{ flex: 1 }}>{title}</Typography.Text>
      {selected && <CheckOutlined aria-hidden />}
    </Flex>
  );
}

export default function ThemeSwitcher() {
  const { t } = useTranslation();
  const previewRoute = useDarkPreviewRoute();
  const { studioAppearance, setStudioAppearance } = useThemeStore();
  if (!previewRoute) return null;

  const items: MenuProps["items"] = [
    {
      key: "light",
      label: <ThemeOption color={appPalette.brand} title={t("theme.light")} selected={studioAppearance === "light"} />,
    },
    {
      type: "group",
      label: t("theme.darkPreviews"),
      children: STUDIO_DARK_PRESETS.map((key) => ({
        key,
        label: (
          <ThemeOption
            title={t(`theme.studio.${key}`)}
            color={studioDarkThemes[key].palette.brand}
            selected={studioAppearance === key}
          />
        ),
      })),
    },
  ];
  const handleClick: MenuProps["onClick"] = ({ key }) => {
    if (key === "light" || isStudioDarkPreset(key)) setStudioAppearance(key);
  };

  return (
    <ConfigProvider theme={compactMenuTheme}>
      <Dropdown
        menu={{ items, onClick: handleClick, selectedKeys: [studioAppearance] }}
        trigger={["click"]}
        placement="bottomRight"
      >
        <Button
          type="text"
          shape="circle"
          icon={<BgColorsOutlined />}
          title={t("theme.switchTheme")}
          aria-label={t("theme.switchTheme")}
        />
      </Dropdown>
    </ConfigProvider>
  );
}
