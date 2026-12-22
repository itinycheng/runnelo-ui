/**
 * SSO round-trip helpers for the login page: read callback parameters, build
 * reauthentication URLs, and persist the internal return path. `safeReturnTo`
 * also guards the route restored after LOCAL login.
 */
import type { AuthType } from "@/constants/enums";
import { STORAGE_KEYS } from "@/constants/storage";
import { DASHBOARD_PATH } from "@/router/paths";
import type { LoginRequest } from "@/types/auth";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

export function readSsoCallback(search: string): LoginRequest | null {
  const params = new URLSearchParams(search);
  const ticket = params.get("ticket");
  const code = params.get("code");
  if (isNonEmptyString(ticket)) return { ticket };
  if (isNonEmptyString(code)) {
    const state = params.get("state");
    return state === null ? { code } : { code, state };
  }
  return null;
}

export function clearUrlSearch(): void {
  window.history.replaceState(window.history.state, "", window.location.pathname + window.location.hash);
}

export function safeReturnTo(value: string | null): string {
  if (value === null || !value.startsWith("/")) {
    return DASHBOARD_PATH;
  }

  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : DASHBOARD_PATH;
  } catch {
    return DASHBOARD_PATH;
  }
}

export function rememberReturnTo(returnTo: string): void {
  sessionStorage.setItem(STORAGE_KEYS.authReturnTo, returnTo);
}

export function savedReturnTo(): string | null {
  return sessionStorage.getItem(STORAGE_KEYS.authReturnTo);
}

export function consumeReturnTo(fallback = DASHBOARD_PATH): string {
  const returnTo = safeReturnTo(savedReturnTo() ?? fallback);
  sessionStorage.removeItem(STORAGE_KEYS.authReturnTo);
  return returnTo;
}

export function addReauthentication(url: string, authType: AuthType, failed: boolean): string {
  if (!failed) return url;
  const parsed = new URL(url, window.location.origin);
  if (authType === "OIDC") parsed.searchParams.set("prompt", "login");
  if (authType === "CAS") parsed.searchParams.set("renew", "true");
  return parsed.toString();
}
