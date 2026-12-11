import type { CSSProperties } from "react";

import { appPalette } from "@/theme";

interface BrandLogoProps {
  color?: string | undefined;
  height?: number;
  className?: string;
  style?: CSSProperties;
}

const WORDMARK_PATH = "/runnelo-wordmark.svg?v=adaptive";
const wordmarkMask = `url(${WORDMARK_PATH}) no-repeat center / contain`;

export default function BrandLogo({ color = appPalette.brand, height = 28, className, style }: BrandLogoProps) {
  return (
    <span
      className={className}
      role="img"
      aria-label="Runnelo"
      style={{ display: "inline-flex", alignItems: "center", ...style }}
    >
      <span
        aria-hidden
        style={{
          display: "block",
          flexShrink: 0,
          width: Math.round(height * 3.75),
          height,
          backgroundColor: color,
          mask: wordmarkMask,
          WebkitMask: wordmarkMask,
        }}
      />
    </span>
  );
}
