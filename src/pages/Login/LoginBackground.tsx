import { useEffect, useState } from "react";

import {
  activeRouteMarkerStyle,
  activeRouteStyle,
  backgroundStyle,
  movingRouteStyle,
  routeMarkerStyle,
  routeSceneStyle,
  routeStyle,
} from "./Login.styles";

interface RoutePath {
  d: string;
  kind?: "active" | "moving";
}

interface RouteMarker {
  cx: number;
  cy: number;
  active?: boolean;
}

const desktopRoutes: RoutePath[] = [
  { d: "M-80 120 C170 100 270 340 510 318 S880 80 1530 175" },
  { d: "M-80 205 C160 180 330 412 540 390 S910 145 1530 255" },
  { d: "M-80 290 C170 260 325 455 540 425 S930 205 1530 338", kind: "active" },
  { d: "M-80 380 C190 340 365 505 555 470 S980 280 1530 425" },
  { d: "M-80 478 C160 440 305 565 535 535 S900 365 1530 512", kind: "moving" },
  { d: "M-80 575 C200 520 340 625 550 590 S970 455 1530 595" },
  { d: "M-80 680 C230 610 390 700 585 660 S1030 545 1530 685" },
  { d: "M-80 785 C230 700 400 780 615 735 S1080 655 1530 778" },
];

const desktopMarkers: RouteMarker[] = [
  { cx: 185, cy: 280 },
  { cx: 356, cy: 429, active: true },
  { cx: 1092, cy: 245, active: true },
  { cx: 1278, cy: 307 },
  { cx: 286, cy: 622 },
  { cx: 1188, cy: 588 },
];

const mobileRoutes: RoutePath[] = [
  { d: "M-40 80 C75 70 145 170 430 120" },
  { d: "M-40 165 C85 145 155 235 430 188" },
  { d: "M-40 255 C85 225 185 320 430 275", kind: "moving" },
  { d: "M-40 590 C75 560 165 625 430 585" },
  { d: "M-40 675 C95 625 175 710 430 655", kind: "active" },
  { d: "M-40 770 C100 705 210 805 430 755" },
];

const mobileMarkers: RouteMarker[] = [
  { cx: 92, cy: 160 },
  { cx: 305, cy: 188 },
  { cx: 110, cy: 650, active: true },
  { cx: 320, cy: 680 },
];

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => {
      setMatches(media.matches);
    };
    update();
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
    };
  }, [query]);
  return matches;
}

function FlowRoutes({ mobile, reducedMotion }: { mobile: boolean; reducedMotion: boolean }) {
  const routes = mobile ? mobileRoutes : desktopRoutes;
  const markers = mobile ? mobileMarkers : desktopMarkers;
  return (
    <svg
      data-layout={mobile ? "mobile" : "desktop"}
      viewBox={mobile ? "0 0 390 844" : "0 0 1440 900"}
      preserveAspectRatio="xMidYMid slice"
      style={routeSceneStyle(mobile)}
    >
      <g>
        {routes.map((route) => (
          <path
            key={route.d}
            data-route={route.kind ?? "ambient"}
            d={route.d}
            style={route.kind === "active" ? activeRouteStyle : route.kind === "moving" ? movingRouteStyle : routeStyle}
          >
            {route.kind && !reducedMotion && (
              <animate
                attributeName="stroke-dashoffset"
                from="0"
                to={route.kind === "active" ? "-240" : "240"}
                dur={route.kind === "active" ? "13s" : "24s"}
                repeatCount="indefinite"
              />
            )}
          </path>
        ))}
      </g>
      <g>
        {markers.map((marker) => (
          <circle
            key={`${String(marker.cx)}-${String(marker.cy)}`}
            cx={marker.cx}
            cy={marker.cy}
            r={marker.active === true ? 3.5 : 4}
            style={marker.active === true ? activeRouteMarkerStyle : routeMarkerStyle}
          />
        ))}
      </g>
    </svg>
  );
}

export default function LoginBackground() {
  const mobile = useMediaQuery("(max-width: 760px)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  return (
    <div style={backgroundStyle} data-testid="login-background" aria-hidden="true">
      <FlowRoutes mobile={mobile} reducedMotion={reducedMotion} />
    </div>
  );
}
