import { useMemo } from "react";
import { create } from "zustand";

import { getUserInfo, login as apiLogin, logout as apiLogout } from "@/api/auth";
import { queryKeys } from "@/api/queryKeys";
import { getAllWorkspaces } from "@/api/workspace";
import { queryClient } from "@/app/queryClient";
import type { Permission } from "@/constants/enums";
import { STORAGE_KEYS } from "@/constants/storage";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { AuthState, LoginRequest } from "@/types/auth";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { computeEffectivePermissions } from "@/utils/permission";

let sessionVersion = 0;
let restoring: Promise<void> | undefined;

export const useAuthStore = create<AuthState>(() => ({
  token: localStorage.getItem(STORAGE_KEYS.token),
  user: null,
  isAuthenticated: false,

  login,
  clearSession,
  restoreSession,
  loadUserInfo,
  logout,
}));

function clearSession(): void {
  sessionVersion++;
  restoring = undefined;
  localStorage.removeItem(STORAGE_KEYS.token);
  useAuthStore.setState({ token: null, user: null, isAuthenticated: false });
  useWorkspaceStore.getState().reset();
  queryClient.clear();
}

async function bootstrapSession(token: string, preferredId: number | null, version: number, interactive: boolean) {
  // Both endpoints accept an unscoped token. Validate the profile first so a
  // locked account fails before fetching workspace data.
  const user = await getUserInfo(token, interactive);
  const workspaces = await getAllWorkspaces(token, interactive);
  if (version !== sessionVersion) throw new Error("Session changed during authentication");

  localStorage.setItem(STORAGE_KEYS.token, token);
  queryClient.setQueryData(queryKeys.workspaces, workspaces);
  useWorkspaceStore.getState().applyWorkspaces(workspaces, preferredId);
  useAuthStore.setState({ token, user, isAuthenticated: true });
}

async function login(credentials: LoginRequest): Promise<void> {
  clearSession();
  const version = sessionVersion;
  const { token, workspaceId } = await apiLogin(credentials);
  if (!token || version !== sessionVersion) throw new Error("Session could not be established");
  await bootstrapSession(token, workspaceId, version, true);
}

function restoreSession(): Promise<void> {
  const { token, isAuthenticated } = useAuthStore.getState();
  if (!isNonEmptyString(token) || isAuthenticated) return Promise.resolve();
  if (restoring) return restoring;

  const version = sessionVersion;
  const request = bootstrapSession(token, useWorkspaceStore.getState().currentId, version, false)
    .catch((error: unknown) => {
      if (version === sessionVersion && error instanceof Error && "code" in error && error.code === 10031) {
        clearSession();
      }
      throw error;
    })
    .finally(() => {
      if (restoring === request) restoring = undefined;
    });
  restoring = request;
  return request;
}

async function loadUserInfo(): Promise<void> {
  const version = sessionVersion;
  const workspaceId = useWorkspaceStore.getState().currentId;
  const user = await getUserInfo();
  if (version !== sessionVersion || workspaceId !== useWorkspaceStore.getState().currentId) return;
  useAuthStore.setState({ user });
}

async function logout(): Promise<string | undefined> {
  const token = useAuthStore.getState().token;
  try {
    if (!isNonEmptyString(token)) return undefined;
    const { redirectUrl } = await apiLogout(token);
    return isNonEmptyString(redirectUrl) ? redirectUrl : undefined;
  } finally {
    clearSession();
  }
}

/**
 * Effective Permissions for the current user, scoped to the active workspace.
 * Derived (not persisted): union of the global role's permissions and the
 * current workspace role's permissions.
 */
export function useAuthPermissions(): Permission[] {
  const user = useAuthStore((s) => s.user);
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentId);
  return useMemo(() => {
    if (!user) return [];
    return computeEffectivePermissions(user.roles, currentWorkspaceId);
  }, [user, currentWorkspaceId]);
}
