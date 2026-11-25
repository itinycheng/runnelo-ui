import type { CSSProperties } from "react";

export const loginPageStyle: CSSProperties = {
  position: "relative",
  minHeight: "100vh",
  overflow: "hidden",
  background: "var(--ant-color-bg-layout)",
};

export const loginCardStyle: CSSProperties = {
  zIndex: 1,
  width: 400,
  maxWidth: "calc(100vw - 32px)",
};

export const backgroundStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  overflow: "hidden",
  pointerEvents: "none",
};

export function routeSceneStyle(mobile: boolean): CSSProperties {
  return { width: "100%", height: "100%", opacity: mobile ? 0.46 : 0.68 };
}

export const routeStyle: CSSProperties = {
  fill: "none",
  stroke: "color-mix(in srgb, var(--ant-color-text-tertiary) 36%, transparent)",
  strokeWidth: 1.1,
};

export const activeRouteStyle: CSSProperties = {
  ...routeStyle,
  stroke: "color-mix(in srgb, var(--ant-color-primary) 72%, transparent)",
  strokeWidth: 1.55,
  strokeDasharray: "7 17",
};

export const movingRouteStyle: CSSProperties = {
  ...routeStyle,
  strokeDasharray: "2 15",
};

export const routeMarkerStyle: CSSProperties = {
  fill: "var(--ant-color-bg-layout)",
  stroke: "color-mix(in srgb, var(--ant-color-text-tertiary) 55%, transparent)",
  strokeWidth: 1,
};

export const activeRouteMarkerStyle: CSSProperties = {
  fill: "color-mix(in srgb, var(--ant-color-primary) 75%, transparent)",
};
