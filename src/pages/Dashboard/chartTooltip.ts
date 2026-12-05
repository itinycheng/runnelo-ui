import type { TooltipProps } from "recharts";

export const chartTooltip = {
  contentStyle: {
    backgroundColor: "var(--ant-color-bg-elevated)",
    border: "1px solid var(--ant-color-border-secondary)",
    borderRadius: "var(--ant-border-radius)",
    padding: "var(--ant-padding-xs) var(--ant-padding-sm)",
    fontSize: "var(--ant-font-size)",
    boxShadow: "var(--ant-box-shadow-secondary)",
  },
  labelStyle: { color: "var(--ant-color-text-secondary)", fontWeight: 500 },
  itemStyle: { color: "var(--ant-color-text)", paddingBlock: 0 },
  wrapperStyle: { zIndex: 1 },
} satisfies Pick<TooltipProps, "contentStyle" | "labelStyle" | "itemStyle" | "wrapperStyle">;
