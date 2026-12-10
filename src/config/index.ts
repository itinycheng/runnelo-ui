import { isNonEmptyString } from "@/utils/isNonEmptyString";
/**
 * Central runtime configuration.
 *
 * This module reads shared defaults from .env and mode-specific overrides
 * from .env.[mode] through `import.meta.env`.
 */

/** Application metadata, injected at build time from package.json. */
export const APP = {
  name: __APP_NAME__,
  version: __APP_VERSION__,
} as const;

/** HTTP client configuration (see src/utils/request.ts). */
export const API = {
  /** Base URL prepended to every request. */
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "",
  /** Request timeout in milliseconds. */
  timeout: Number(import.meta.env.VITE_API_TIMEOUT) || 30_000,
} as const;

/**
 * How the app talks to its API:
 * - "mock"   — in-browser MSW mocks, no backend (development only)
 * - "proxy"  — dev server proxies VITE_API_BASE_URL to VITE_API_PROXY (real backend)
 * - "direct" — call VITE_API_BASE_URL directly (staging / production)
 */
const configuredApiMode = import.meta.env.VITE_API_MODE;
export const API_MODE = isNonEmptyString(configuredApiMode) ? configuredApiMode : "mock";

/** Whether to start MSW request mocking (development only). Active only in "mock" mode. */
export const ENABLE_MOCK = API_MODE === "mock";

/** Definition groups are enabled for the current development mock. */
export const USE_MOCK_DEFINITION_GROUPS = import.meta.env.DEV && ENABLE_MOCK;

export function getConfiguredEnvironmentIdentity() {
  const label = import.meta.env.VITE_ENV_LABEL?.trim() ?? "";
  const header = import.meta.env.VITE_ENV_HEADER === "true";
  if (!label && !header) return null;

  const color = import.meta.env.VITE_ENV_COLOR ?? "";
  return {
    label,
    color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#475569",
    showLabel: Boolean(label),
    header,
    watermark: Boolean(label) && import.meta.env.VITE_ENV_WATERMARK === "true",
  };
}
