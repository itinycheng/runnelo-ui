import { isOneOf } from "../utils/isOneOf";

const API_MODES = ["mock", "proxy", "direct"] as const;

function parseTimeout(value: string | undefined): number {
  if (value === undefined) return 30_000;
  const timeout = Number(value.trim());
  if (!Number.isFinite(timeout) || timeout <= 0) throw new Error("VITE_API_TIMEOUT must be a finite positive number.");
  return timeout;
}

function parseProxy(apiPrefix: string, target: string | undefined) {
  if (!/^\/(?!\/)[^?#]+$/.test(apiPrefix)) {
    throw new Error("Proxy mode requires VITE_API_BASE_URL to be a non-root path such as /api.");
  }
  const proxyTarget = target?.trim() ?? "";
  if (!URL.canParse(proxyTarget) || !/^https?:\/\//i.test(proxyTarget)) {
    throw new Error("Proxy mode requires VITE_API_PROXY to be a valid HTTP or HTTPS URL.");
  }
  return { baseURL: apiPrefix.replace(/\/+$/, ""), proxyTarget };
}

export function parseApiEnvironment(env: Readonly<Record<string, string | undefined>>) {
  const mode = env["VITE_API_MODE"]?.trim() ?? "direct";
  if (!isOneOf(API_MODES, mode)) throw new Error("VITE_API_MODE must be mock, proxy, or direct.");
  const timeout = parseTimeout(env["VITE_API_TIMEOUT"]);
  const baseURL = env["VITE_API_BASE_URL"]?.trim() ?? "";
  if (mode === "direct") return { mode, baseURL, timeout };

  const apiPrefix = baseURL || "/api";
  if (mode === "proxy") return { mode, ...parseProxy(apiPrefix, env["VITE_API_PROXY"]), timeout };
  // MSW handlers are registered at /api.
  if (apiPrefix !== "/api") throw new Error("Mock mode requires VITE_API_BASE_URL=/api.");
  return { mode, baseURL: apiPrefix, timeout };
}
