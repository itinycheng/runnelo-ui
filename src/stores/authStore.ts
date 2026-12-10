import { useMemo } from "react";
import { create } from "zustand";
import type { AuthState, AuthUser } from "@/types/auth";
import { ROLE_PERMISSIONS, type Permission } from "@/constants/enums";
import { login as apiLogin, logout as apiLogout, getUserInfo, type LoginRequest } from "@/api/auth";
import { getAllWorkspaces } from "@/api/workspace";
import { queryKeys } from "@/api/queryKeys";
import { computeEffectivePermissions } from "@/utils/permission";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { STORAGE_KEYS } from "@/constants/storage";
import { queryClient } from "@/app/queryClient";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

// Bump whenever the shape or vocabulary of the persisted auth changes (e.g. a
// permission-key rename). On mismatch we drop the stale token+user so the user
// is sent to login and re-authenticates cleanly instead of dead-ending on 403.
// v3: `user.roles` moved from string[] to the backend's UserRoles shape.
const AUTH_SCHEMA_VERSION = "4";

function migrateAuthSchema(): void {
  if (localStorage.getItem(STORAGE_KEYS.authVersion) === AUTH_SCHEMA_VERSION) return;
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.user);
  localStorage.setItem(STORAGE_KEYS.authVersion, AUTH_SCHEMA_VERSION);
}

function storeUser(user: AuthUser): void {
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
}

// Runs once at module load, before the store reads the saved session.
migrateAuthSchema();

export const useAuthStore = create<AuthState>((set, get) => {
  let sessionVersion = 0;
  let restoring: Promise<void> | undefined;

  function clearSession(): void {
    sessionVersion++;
    restoring = undefined;
    localStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.user);
    set({ token: null, user: null, isAuthenticated: false });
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
    storeUser(user);
    queryClient.setQueryData(queryKeys.workspaces, workspaces);
    useWorkspaceStore.getState().applyWorkspaces(workspaces, preferredId);
    set({ token, user, isAuthenticated: true });
  }

  async function authenticate(credentials: LoginRequest): Promise<void> {
    clearSession();
    const version = sessionVersion;
    const { token, workspaceId } = await apiLogin(credentials);
    if (!token || version !== sessionVersion) throw new Error("Session could not be established");
    await bootstrapSession(token, workspaceId, version, true);
  }

  return {
    token: localStorage.getItem(STORAGE_KEYS.token),
    user: null,
    isAuthenticated: false,

    login: (username, password) => authenticate({ username, password }),
    loginSso: authenticate,
    clearSession,

    restoreSession: () => {
      const { token, isAuthenticated } = get();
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
    },

    loadUserInfo: async () => {
      const version = sessionVersion;
      const workspaceId = useWorkspaceStore.getState().currentId;
      const user = await getUserInfo();
      if (version !== sessionVersion || workspaceId !== useWorkspaceStore.getState().currentId) return;
      storeUser(user);
      set({ user });
    },

    logout: async () => {
      const token = get().token;
      try {
        return isNonEmptyString(token)
          ? isNonEmptyString((await apiLogout(token)).redirectUrl)
            ? (await apiLogout(token)).redirectUrl
            : undefined
          : undefined;
      } finally {
        clearSession();
      }
    },

    checkToken: () => isNonEmptyString(get().token),
  };
});

/**
 * Effective Permissions for the current user, scoped to the active workspace.
 * Derived (not persisted): union of the global role's permissions and the
 * current workspace role's permissions.
 */
export function useAuthPermissions(): Permission[] {
  const user = useAuthStore((s) => s.user);
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentId);
  const hasWorkspace = useWorkspaceStore((s) => s.workspaces.some((workspace) => workspace.id === currentWorkspaceId));
  return useMemo(() => {
    if (!user) return [];
    // Every persisted workspace role includes the two VIEW permissions.
    // Membership from /workspace/list establishes that baseline.
    if (user.legacyWorkspaceAccess === true && hasWorkspace) return ROLE_PERMISSIONS.VIEWER;
    return computeEffectivePermissions(user.roles, currentWorkspaceId);
  }, [user, currentWorkspaceId, hasWorkspace]);
}
