import type { ProLayoutProps } from "@ant-design/pro-components";
import { theme as antTheme, type ThemeConfig } from "antd";

import { SIDEBAR_PADDING } from "@/constants/layout";

export const APP_HEADER_HEIGHT = 46;

export const APP_APPEARANCE = {
  LIGHT: "light",
  DARK: "dark",
} as const;

export type AppAppearance = (typeof APP_APPEARANCE)[keyof typeof APP_APPEARANCE];

interface AppPalette {
  brand: string;
  accent: string;
  primaryButtonText: string;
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

const lightPalette: AppPalette = {
  brand: "#1765A9",
  accent: "#1765A9",
  primaryButtonText: "#FFFFFF",
  selectionIndicator: "#1765A9",
  accentHover: "#12548E",
  accentActive: "#104576",
  accentSoft: "#E9F3FC",
  accentSoftHover: "#D6E9FA",
  focusShadow: "rgba(23, 101, 169, 0.16)",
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
};

const darkPalettes = {
  "soft-cyan": {
    brand: "#76C7D3",
    accent: "#76C7D3",
    primaryButtonText: "#0E1D2C",
    selectionIndicator: "#76C7D3",
    accentHover: "#91D4DE",
    accentActive: "#A9DEE6",
    accentSoft: "#1F3440",
    accentSoftHover: "#284451",
    focusShadow: "rgba(118, 199, 211, 0.24)",
    ink: "#F1F4F8",
    inkSecondary: "#CCD6E1",
    inkTertiary: "#AEBBC9",
    inkQuaternary: "#738397",
    border: "#495463",
    borderSubtle: "#35404D",
    canvas: "#15191F",
    surface: "#20262E",
    surfaceSubtle: "#181E26",
    hover: "#2A3440",
  },
  "ice-blue": {
    brand: "#56C8FF",
    accent: "#56C8FF",
    primaryButtonText: "#16283C",
    selectionIndicator: "#4C96FF",
    accentHover: "#7AD6FF",
    accentActive: "#9CE1FF",
    accentSoft: "#1C2F44",
    accentSoftHover: "#263D56",
    focusShadow: "rgba(86, 200, 255, 0.24)",
    ink: "#F0F4FA",
    inkSecondary: "#C5D0E0",
    inkTertiary: "#AAB7CA",
    inkQuaternary: "#7486A0",
    border: "#3C485A",
    borderSubtle: "#2A3443",
    canvas: "#10141C",
    surface: "#191F2A",
    surfaceSubtle: "#141923",
    hover: "#242D3A",
  },
} satisfies Record<string, AppPalette>;

export const appThemes = {
  [APP_APPEARANCE.LIGHT]: createAppearance(APP_APPEARANCE.LIGHT, lightPalette),
  [APP_APPEARANCE.DARK]: createAppearance(APP_APPEARANCE.DARK, darkPalettes["soft-cyan"]),
} satisfies Record<AppAppearance, ReturnType<typeof createAppearance>>;

function createControlComponents(palette: AppPalette): NonNullable<ThemeConfig["components"]> {
  return {
    Button: {
      defaultShadow: "none",
      primaryShadow: "none",
      dangerShadow: "none",
      fontWeight: 500,
      primaryColor: palette.primaryButtonText,
      defaultColor: palette.inkSecondary,
      defaultBorderColor: palette.borderSubtle,
      textTextColor: palette.inkSecondary,
      textTextHoverColor: palette.ink,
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
      optionSelectedFontWeight: 400,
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

function createAppTheme(palette: AppPalette, dark = false) {
  return {
    algorithm: dark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
    // Ant Design reuses a CSS variable scope by key, so each appearance needs its own scope.
    cssVar: { prefix: "ant", key: dark ? "runnelo-dark" : "runnelo-light" },
    token: {
      colorPrimary: palette.accent,
      colorPrimaryHover: palette.accentHover,
      colorPrimaryActive: palette.accentActive,
      colorPrimaryBg: palette.accentSoft,
      colorPrimaryBgHover: palette.accentSoftHover,
      colorPrimaryBorder: palette.accentSoftHover,
      colorPrimaryBorderHover: palette.accentHover,
      colorInfo: dark ? "#86B6F5" : palette.accent,
      colorSuccess: dark ? "#7BD6A4" : "#389E0D",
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
  } satisfies ThemeConfig;
}

function createLayoutToken(palette: AppPalette): ProLayoutProps["token"] {
  return {
    bgLayout: palette.canvas,
    header: {
      colorBgHeader: palette.canvas,
      colorBgMenuElevated: palette.surface,
      colorTextMenu: palette.inkSecondary,
      colorTextMenuActive: palette.ink,
      colorTextMenuSelected: palette.accentActive,
      colorBgMenuItemHover: "transparent",
      colorBgMenuItemSelected: "transparent",
      colorBgRightActionsItemHover: "transparent",
      heightLayoutHeader: APP_HEADER_HEIGHT,
    },
    sider: {
      colorMenuBackground: palette.canvas,
      colorMenuItemDivider: palette.borderSubtle,
      colorTextMenu: palette.inkSecondary,
      colorTextMenuSelected: palette.accentActive,
      colorBgMenuItemSelected: palette.accentSoft,
      paddingInlineLayoutMenu: SIDEBAR_PADDING,
      paddingBlockLayoutMenu: SIDEBAR_PADDING,
    },
    pageContainer: {
      paddingBlockPageContainerContent: 0,
      paddingInlinePageContainerContent: 0,
    },
  };
}

function createAppearance(mode: AppAppearance, palette: AppPalette) {
  return {
    palette,
    config: createAppTheme(palette, mode === APP_APPEARANCE.DARK),
    layoutTokens: createLayoutToken(palette),
  };
}

/** Compact popup menu rows — for dropdown / context menus (keeps nav/sidebar menus at default). */
export const compactMenuTheme: ThemeConfig = {
  cssVar: { prefix: "ant" },
  components: { Menu: { itemHeight: 30, itemMarginBlock: 2 } },
};
