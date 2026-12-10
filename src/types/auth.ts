import type { UserRoles } from "@/types/entities";
import type { UserStatus } from "@/constants/enums";

/**
 * Current authenticated user, sourced from GET /user/info.
 * `roles` uses the UserRoles shape (global role + per-workspace roles);
 * effective Permissions are derived from it via computeEffectivePermissions,
 * never persisted directly.
 */
export interface AuthUser {
  username: string;
  roles: UserRoles;
  /** The backend supplied fixed legacy labels; only accessible workspace membership is known. */
  legacyWorkspaceAccess?: boolean | undefined;
  status?: UserStatus | undefined;
  avatar?: string | undefined;
}

export interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  loginSso: (credentials: { ticket?: string; code?: string; state?: string }) => Promise<void>;
  restoreSession: () => Promise<void>;
  clearSession: () => void;
  /** Refresh the profile for the active session. */
  loadUserInfo: () => Promise<void>;
  logout: () => Promise<string | undefined>;
  checkToken: () => boolean;
}
