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
  baseURL: __API_BASE_URL__,
  /** Request timeout in milliseconds. */
  timeout: __API_TIMEOUT__,
} as const;

/** Whether the selected environment enables the MSW mock server. */
export const ENABLE_MOCK = __ENABLE_MOCK__;

/** Definition groups are implemented by the MSW mock server. */
export const USE_MOCK_DEFINITION_GROUPS = ENABLE_MOCK;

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
