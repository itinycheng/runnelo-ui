import type { UserRoles } from "@/types/entities";

/**
 * Current authenticated user, sourced from GET /user/info.
 * `roles` uses the UserRoles shape (global role + per-workspace roles);
 * effective Permissions are derived from it via computeEffectivePermissions,
 * never persisted directly.
 */
export interface AuthUser {
  username: string;
  roles: UserRoles;
  avatar: string | null;
}

export type LoginRequest = {
  username?: string;
  password?: string;
  ticket?: string;
  code?: string;
  state?: string;
  workspaceId?: number;
} & ({ username: string; password: string } | { ticket: string } | { code: string });

export interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  restoreSession: () => Promise<void>;
  clearSession: () => void;
  /** Refresh the profile for the active session. */
  loadUserInfo: () => Promise<void>;
  logout: () => Promise<string | undefined>;
}
