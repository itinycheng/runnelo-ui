import type { ThemeConfig } from "antd";
import type { ProLayoutProps } from "@ant-design/pro-components";

export type ThemePresetKey = "coral" | "graphite" | "moss";

interface AppPalette {
  label: string;
  description: string;
  brand: string;
  accent: string;
  selectionIndicator: string;
  accentHover: string;
  accentActive: string;
  accentSoft: string;
  accentSoftHover: string;
  focusShadow: string;
  ink: string;
  inkSecondary: string;
  inkTertiary: string;
  inkQuaternary: string;
  border: string;
  borderSubtle: string;
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  hover: string;
}

const neutral = {
  ink: "#18181B",
  inkSecondary: "#52525B",
  inkTertiary: "#71717A",
  inkQuaternary: "#A1A1AA",
  border: "#E4E4E7",
  borderSubtle: "#EAEAED",
  canvas: "#F7F7F8",
  surface: "#FFFFFF",
  surfaceSubtle: "#FAFAFA",
  hover: "#F4F4F5",
} as const;

/** Three intentionally distinct review themes. Only one will survive selection. */
export const appPalettes: Record<ThemePresetKey, AppPalette> = {
  coral: {
    ...neutral,
    label: "Runnelo Coral",
    description: "Warm coral with a clear product signature",
    brand: "#E6526F",
    accent: "#C43F5B",
    selectionIndicator: "#C43F5B",
    accentHover: "#C94762",
    accentActive: "#A9334D",
    accentSoft: "#FFF0F3",
    accentSoftHover: "#FFE1E8",
    focusShadow: "rgba(196, 63, 91, 0.14)",
  },
  graphite: {
    ...neutral,
    label: "Graphite Mono",
    description: "Nearly monochrome, quiet and tool-like",
    brand: "#27272A",
    accent: "#27272A",
    selectionIndicator: "#7D7D86",
    accentHover: "#3F3F46",
    accentActive: "#18181B",
    accentSoft: "#F4F4F5",
    accentSoftHover: "#E4E4E7",
    focusShadow: "rgba(39, 39, 42, 0.16)",
  },
  moss: {
    ...neutral,
    label: "Terminal Moss",
    description: "Muted terminal green with an industrial systems feel",
    brand: "#667C32",
    accent: "#52672C",
    selectionIndicator: "#74864B",
    accentHover: "#647B37",
    accentActive: "#3F501F",
    accentSoft: "#F2F6EA",
    accentSoftHover: "#E5EDD7",
    focusShadow: "rgba(82, 103, 44, 0.16)",
  },
};

export const THEME_PRESET_KEYS = Object.keys(appPalettes) as ThemePresetKey[];
export const DEFAULT_THEME_PRESET: ThemePresetKey = "coral";
export const APP_HEADER_HEIGHT = 46;
export const DATA_FONT_SIZE = 15;

export function isThemePresetKey(value: string | null): value is ThemePresetKey {
  return value != null && THEME_PRESET_KEYS.includes(value as ThemePresetKey);
}

function createControlComponents(palette: AppPalette): NonNullable<ThemeConfig["components"]> {
  return {
    Button: {
      defaultShadow: "none",
      primaryShadow: "none",
      dangerShadow: "none",
      fontWeight: 500,
      defaultHoverBg: palette.surfaceSubtle,
      defaultHoverColor: palette.ink,
      defaultHoverBorderColor: palette.inkQuaternary,
      textHoverBg: palette.hover,
    },
    Card: {
      headerBg: palette.surface,
      actionsBg: palette.surfaceSubtle,
      lineWidth: 1,
      headerHeight: 44,
      headerHeightSM: 38,
      headerFontSize: 16,
      headerFontSizeSM: 14,
      headerPadding: 16,
      headerPaddingSM: 12,
      bodyPadding: 16,
      bodyPaddingSM: 12,
    },
    Form: {
      itemMarginBottom: 16,
    },
    Input: {
      activeBorderColor: palette.accent,
      hoverBorderColor: palette.inkQuaternary,
      activeShadow: `0 0 0 2px ${palette.focusShadow}`,
    },
    Select: {
      activeBorderColor: palette.accent,
      hoverBorderColor: palette.inkQuaternary,
      activeOutlineColor: palette.focusShadow,
      optionSelectedBg: palette.accentSoft,
      optionActiveBg: palette.hover,
    },
    Segmented: {
      itemColor: palette.inkSecondary,
      itemHoverColor: palette.ink,
      itemHoverBg: palette.hover,
      itemActiveBg: palette.accentSoftHover,
      itemSelectedBg: palette.surface,
      itemSelectedColor: palette.accentActive,
      trackBg: palette.hover,
    },
  };
}

function createNavigationComponents(palette: AppPalette): NonNullable<ThemeConfig["components"]> {
  return {
    Menu: {
      itemPaddingInline: 16,
      itemBorderRadius: 4,
      subMenuItemBorderRadius: 4,
      itemHoverBg: palette.hover,
      itemSelectedBg: palette.accentSoft,
      itemSelectedColor: palette.accentActive,
      horizontalItemHoverBg: palette.hover,
      horizontalItemSelectedBg: palette.accentSoft,
      horizontalItemSelectedColor: palette.accentActive,
      activeBarBorderWidth: 0,
    },
    Tabs: {
      titleFontSize: 14,
      titleFontSizeSM: 13,
      inkBarColor: palette.accent,
      itemColor: palette.inkSecondary,
      itemHoverColor: palette.ink,
      itemActiveColor: palette.accentActive,
      itemSelectedColor: palette.accentActive,
      cardBg: palette.surfaceSubtle,
    },
  };
}

function createDataComponents(palette: AppPalette): NonNullable<ThemeConfig["components"]> {
  return {
    Table: {
      cellFontSize: DATA_FONT_SIZE,
      cellFontSizeMD: DATA_FONT_SIZE,
      cellFontSizeSM: DATA_FONT_SIZE,
      cellPaddingBlock: 8,
      cellPaddingBlockMD: 8,
      cellPaddingBlockSM: 7,
      headerBg: palette.surfaceSubtle,
      headerColor: palette.inkSecondary,
      headerSplitColor: palette.border,
      headerBorderRadius: 6,
      borderColor: palette.borderSubtle,
      headerSortActiveBg: palette.hover,
      headerSortHoverBg: palette.borderSubtle,
      bodySortBg: palette.surfaceSubtle,
      rowExpandedBg: palette.surfaceSubtle,
      rowHoverBg: palette.hover,
      rowSelectedBg: palette.accentSoft,
      rowSelectedHoverBg: palette.accentSoftHover,
    },
    Tag: {
      defaultBg: palette.hover,
      defaultColor: palette.inkSecondary,
    },
    Tree: {
      colorBgContainer: "transparent",
      indentSize: 0,
      paddingXS: 0,
      marginXS: 0,
      nodeHoverBg: palette.hover,
      nodeHoverColor: palette.ink,
      nodeSelectedBg: palette.accentSoft,
      nodeSelectedColor: palette.accentActive,
      directoryNodeSelectedBg: palette.accentSoft,
      directoryNodeSelectedColor: palette.accentActive,
    },
  };
}

function createAppTheme(palette: AppPalette): ThemeConfig {
  return {
    cssVar: { prefix: "ant" },
    token: {
      colorPrimary: palette.accent,
      colorPrimaryHover: palette.accentHover,
      colorPrimaryActive: palette.accentActive,
      colorPrimaryBg: palette.accentSoft,
      colorPrimaryBgHover: palette.accentSoftHover,
      colorPrimaryBorder: palette.accentSoftHover,
      colorPrimaryBorderHover: palette.accentHover,
      colorInfo: palette.accent,
      colorSuccess: "#389E0D",
      colorLink: palette.accentActive,
      colorLinkHover: palette.accentHover,
      colorLinkActive: palette.accentActive,
      colorText: palette.ink,
      colorIcon: palette.inkSecondary,
      colorTextSecondary: palette.inkSecondary,
      colorTextTertiary: palette.inkTertiary,
      colorTextQuaternary: palette.inkQuaternary,
      colorBorder: palette.border,
      colorBorderSecondary: palette.borderSubtle,
      colorSplit: palette.border,
      colorBgLayout: palette.canvas,
      colorBgContainer: palette.surface,
      colorBgElevated: palette.surface,
      colorFillAlter: palette.surfaceSubtle,
      colorFillContent: palette.hover,
      colorFillContentHover: palette.borderSubtle,
      colorBgTextHover: palette.hover,
      colorBgTextActive: palette.accentSoft,
      colorFillQuaternary: palette.hover,
      controlOutline: palette.focusShadow,
      controlItemBgHover: palette.hover,
      controlItemBgActive: palette.accentSoft,
      controlItemBgActiveHover: palette.accentSoftHover,
      fontSize: 14,
      fontSizeSM: 13,
      fontSizeLG: 16,
      fontSizeHeading5: 16,
      fontSizeHeading4: 20,
      fontFamily: '"Geist Variable", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
      fontFamilyCode: '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace',
      padding: 16,
      paddingSM: 12,
      paddingXS: 8,
      margin: 16,
      marginSM: 12,
      marginXS: 8,
      borderRadius: 6,
      borderRadiusSM: 4,
      borderRadiusLG: 8,
      controlHeight: 32,
      controlHeightSM: 28,
      motionDurationFast: "0.12s",
      motionDurationMid: "0.16s",
    },
    components: {
      ...createControlComponents(palette),
      ...createNavigationComponents(palette),
      ...createDataComponents(palette),
    },
  };
}

function createLayoutToken(palette: AppPalette): ProLayoutProps["token"] {
  return {
    header: {
      colorBgHeader: palette.surface,
      colorTextMenu: palette.inkSecondary,
      colorTextMenuActive: palette.ink,
      colorTextMenuSelected: palette.accentActive,
      colorBgMenuItemHover: "transparent",
      colorBgMenuItemSelected: "transparent",
      heightLayoutHeader: APP_HEADER_HEIGHT,
    },
    sider: {
      colorMenuBackground: palette.surface,
      colorMenuItemDivider: palette.borderSubtle,
      colorTextMenu: palette.inkSecondary,
      colorTextMenuSelected: palette.accentActive,
      colorBgMenuItemSelected: palette.accentSoft,
      paddingInlineLayoutMenu: 6,
      paddingBlockLayoutMenu: 6,
    },
    pageContainer: {
      paddingBlockPageContainerContent: 0,
      paddingInlinePageContainerContent: 0,
    },
  };
}

export const appThemes = Object.fromEntries(
  THEME_PRESET_KEYS.map((key) => [key, createAppTheme(appPalettes[key])]),
) as Record<ThemePresetKey, ThemeConfig>;

export const appLayoutTokens = Object.fromEntries(
  THEME_PRESET_KEYS.map((key) => [key, createLayoutToken(appPalettes[key])]),
) as Record<ThemePresetKey, ProLayoutProps["token"]>;

/** Compact popup menu rows — for dropdown / context menus (keeps nav/sidebar menus at default). */
export const compactMenuTheme: ThemeConfig = {
  cssVar: { prefix: "ant" },
  components: { Menu: { itemHeight: 30, itemMarginBlock: 2 } },
};
