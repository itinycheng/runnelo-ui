/**
 * SSO round-trip helpers for the login page: read callback parameters, build
 * reauthentication URLs, and persist the internal return path. `safeReturnTo`
 * also guards the route restored after LOCAL login.
 */
import type { LoginRequest } from "@/api/auth";
import { STORAGE_KEYS } from "@/constants/storage";

export function readSsoCallback(search: string): LoginRequest | null {
  const params = new URLSearchParams(search);
  const ticket = params.get("ticket");
  const code = params.get("code");
  if (ticket) return { ticket };
  if (code) return { code, state: params.get("state") ?? undefined };
  return null;
}

export function safeReturnTo(value: string | null): string {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export function rememberReturnTo(returnTo: string): void {
  sessionStorage.setItem(STORAGE_KEYS.authReturnTo, returnTo);
}

export function consumeReturnTo(): string {
  const returnTo = safeReturnTo(sessionStorage.getItem(STORAGE_KEYS.authReturnTo));
  sessionStorage.removeItem(STORAGE_KEYS.authReturnTo);
  return returnTo;
}

export function addReauthentication(url: string, authType: string, failed: boolean): string {
  if (!failed) return url;
  const parsed = new URL(url, window.location.origin);
  if (authType === "OIDC") parsed.searchParams.set("prompt", "login");
  if (authType === "CAS") parsed.searchParams.set("renew", "true");
  return parsed.toString();
}
