import { MarkerType, Position } from "@xyflow/react";

export type EdgeStatus = "default" | "success" | "failure";
export type FlowDirection = "TB" | "LR";

export const TASK_NODE_MAX_WIDTH = 160;
export const TASK_NODE_HEIGHT = 40;
export const TASK_PORTS = {
  [Position.Top]: { source: "top-out", target: "top-in", interactive: "target" },
  [Position.Bottom]: { source: "bottom-out", target: "bottom-in", interactive: "source" },
  [Position.Left]: { source: "left-out", target: "left-in", interactive: "target" },
  [Position.Right]: { source: "right-out", target: "right-in", interactive: "source" },
} as const;

export const DEFAULT_FLOW_EDGE = {
  type: "status",
  markerEnd: { type: MarkerType.ArrowClosed, color: "var(--ant-color-text-tertiary)" },
};
