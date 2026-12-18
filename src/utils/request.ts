import axios, {
  type AxiosError,
  AxiosHeaders,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

import { reportAppError } from "@/app/errorFeedback";
import { API } from "@/config";
import { STORAGE_KEYS } from "@/constants/storage";
import i18n from "@/i18n";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { isRecord } from "./isRecord";

export const AUTH_EXPIRED_EVENT = "flink-platform:auth-expired";
const SESSION_EXPIRED_CODES = new Set([401, 50008, 50012, 50014]);

function expireSession(config?: AxiosRequestConfig): boolean {
  const requestToken = getHeader(config?.headers, "X-Token");
  if (!isNonEmptyString(requestToken) || requestToken !== localStorage.getItem(STORAGE_KEYS.token)) return false;
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.workspaceId);
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  return true;
}

declare module "axios" {
  export interface AxiosRequestConfig {
    /** Skip the global error notification for this request (caller handles it inline). */
    suppressErrorToast?: boolean | undefined;
    /** Explicit unscoped session token, or null for a public request. */
    sessionToken?: string | null | undefined;
    /** Bootstrap and other session endpoints never send a workspace header. */
    unscoped?: boolean;
  }
}

const request = axios.create({
  baseURL: API.baseURL,
  timeout: API.timeout,
});

// Request interceptor: attach the headers understood by the deployed backend.
request.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = config.sessionToken === undefined ? localStorage.getItem(STORAGE_KEYS.token) : config.sessionToken;
    if (isNonEmptyString(token)) {
      config.headers["X-Token"] = token;
    }
    const { currentId, scopeSignal } = useWorkspaceStore.getState();
    if (isNonEmptyString(token) && config.sessionToken === undefined && config.unscoped !== true && currentId != null) {
      config.headers["X-Workspace-Id"] = String(currentId);
      config.signal =
        config.signal instanceof AbortSignal ? AbortSignal.any([config.signal, scopeSignal]) : scopeSignal;
    }
    return config;
  },
  undefined,
  { synchronous: true },
);

/** i18n key for each non-401 HTTP status with a dedicated message; falls back to "http.requestFailed". */
const HTTP_STATUS_MESSAGE_KEYS: Record<number, string> = {
  403: "http.forbidden",
  404: "http.notFound",
  500: "http.serverError",
};

function getHeader(headers: unknown, name: string): string | undefined {
  const value = headers instanceof AxiosHeaders ? headers.get(name) : isRecord(headers) ? headers[name] : undefined;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value) && value.every((entry: unknown) => typeof entry === "string")) return value.join(",");
  return undefined;
}

function requestKey(prefix: string, config?: AxiosRequestConfig, code?: number | string): string {
  if (prefix === "network" || prefix === "timeout") return prefix;
  return [prefix, code, config?.method?.toUpperCase(), config?.url].filter(Boolean).join(":");
}

function reportRequestError(
  config: AxiosRequestConfig | undefined,
  input: {
    keyPrefix: string;
    title: string;
    description: string;
    status?: number;
    code?: number | string | undefined;
    headers?: unknown;
    persistent?: boolean;
  },
): void {
  reportAppError({
    key: requestKey(input.keyPrefix, config, input.code ?? input.status),
    title: input.title,
    description: input.description,
    status: input.status,
    code: input.code,
    method: config?.method,
    url: config?.url,
    requestId: getHeader(input.headers, "x-request-id"),
    traceId: getHeader(input.headers, "x-trace-id") ?? getHeader(input.headers, "trace-id"),
    persistent: input.persistent,
  });
}

function httpErrorDescription(status: number): string {
  if (status === 403) return i18n.t("errorFeedback.forbiddenDescription");
  if (status === 404) return i18n.t("errorFeedback.notFoundDescription");
  if (status >= 500) return i18n.t("errorFeedback.serverDescription");
  return i18n.t("errorFeedback.requestDescription");
}

function isLoginLocation(): boolean {
  return window.location.hash.split("?")[0] === "#/login";
}

function handleUnauthorized(config: AxiosRequestConfig | undefined, headers: unknown, code?: number): void {
  if (expireSession(config) && config?.suppressErrorToast !== true && !isLoginLocation()) {
    reportRequestError(config, {
      keyPrefix: "auth-expired",
      title: i18n.t("http.authExpired"),
      description: i18n.t("errorFeedback.authExpiredDescription"),
      status: 401,
      code,
      headers,
      persistent: true,
    });
  }
}

// Response interceptor: unwrap the envelope + unified error messages
request.interceptors.response.use(
  (response: AxiosResponse<unknown>) => {
    try {
      response.data = unwrapEnvelope(response.data);
      return response;
    } catch (err) {
      // Business error (code!==0). Notify here (a rejection from the success
      // handler bypasses this same interceptor's error handler), then propagate.
      const apiError = err instanceof Error ? err : new Error(i18n.t("errorFeedback.operationFailed"), { cause: err });
      const code = "code" in apiError && typeof apiError.code === "number" ? apiError.code : undefined;
      if (code !== undefined && SESSION_EXPIRED_CODES.has(code)) {
        handleUnauthorized(response.config, response.headers, code);
      } else if (response.config.suppressErrorToast !== true) {
        reportRequestError(response.config, {
          keyPrefix: "business",
          title: i18n.t("errorFeedback.operationFailed"),
          description: apiError.message,
          code,
          headers: response.headers,
        });
      }
      return Promise.reject(apiError);
    }
  },
  (error: AxiosError) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    const suppressErrorToast = error.config?.suppressErrorToast;

    if (error.response) {
      const { status } = error.response;

      if (status === 401) {
        handleUnauthorized(error.config, error.response.headers);
      } else if (suppressErrorToast !== true) {
        reportRequestError(error.config, {
          keyPrefix: "http",
          title: i18n.t(HTTP_STATUS_MESSAGE_KEYS[status] ?? "http.requestFailed", { status }),
          description: httpErrorDescription(status),
          status,
          headers: error.response.headers,
          persistent: status >= 500,
        });
      }
    } else if (suppressErrorToast !== true) {
      const timedOut = error.code === "ECONNABORTED";
      reportRequestError(error.config, {
        keyPrefix: timedOut ? "timeout" : "network",
        title: i18n.t(timedOut ? "http.timeout" : "http.networkError"),
        description: i18n.t(timedOut ? "errorFeedback.timeoutDescription" : "errorFeedback.networkDescription"),
        persistent: true,
      });
    }

    return Promise.reject(error);
  },
);

/**
 * Unwrap the backend response envelope `{ code, desc, data }`.
 *
 * Transitional shim: real-backend responses always carry the envelope, but
 * not-yet-migrated MSW mocks return plain bodies. A body is treated as an
 * envelope when it has a numeric `code` alongside `data` or `desc`.
 */
export function unwrapEnvelope(body: unknown): unknown {
  if (!isRecord(body) || typeof body["code"] !== "number" || !("data" in body || "desc" in body)) return body;
  const code = body["code"];
  const desc = body["desc"];
  if (code !== 0) {
    const message = typeof desc === "string" && desc.length > 0 ? desc : i18n.t("http.requestFailed", { status: code });
    throw Object.assign(new Error(message), { code, isBusiness: true });
  }
  return body["data"];
}

/**
 * Thin wrapper around axios that returns unwrapped response data.
 * The response interceptor already unwraps backend envelopes `{ code, desc, data }`
 * (and toasts business errors), while maintaining backward compatibility with
 * plain-body legacy MSW mocks. Use this in api/*.ts to avoid repeating `.then((r) => r.data)`.
 */
export const http = {
  get: <T>(url: string, config?: AxiosRequestConfig) => request.get<T>(url, config).then((r) => r.data),
  post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request.post<T>(url, data, config).then((r) => r.data),
  put: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request.put<T>(url, data, config).then((r) => r.data),
  delete: <T = void>(url: string, config?: AxiosRequestConfig) => request.delete<T>(url, config).then((r) => r.data),
};
