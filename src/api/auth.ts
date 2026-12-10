import { http } from "@/utils/request";
import type { AuthUser } from "@/types/auth";
import type { UserRoles } from "@/types/entities";
import type { UserStatus } from "@/constants/enums";

const publicLoginRequest = { sessionToken: null, suppressErrorToast: true };

export interface LoginRequest {
  username?: string;
  password?: string;
  ticket?: string;
  code?: string;
  state?: string;
}

export interface LoginResponse {
  token: string;
  /** Server-resolved starting workspace (from the user's roles); null if none. */
  workspaceId: number | null;
}

/** POST /login. No user is returned — callers must follow up with getUserInfo(). */
export function login(data: LoginRequest): Promise<LoginResponse> {
  return http.post<LoginResponse>("/login", data, publicLoginRequest);
}

export function logout(token: string): Promise<{ redirectUrl?: string }> {
  return http.post<{ redirectUrl?: string }>("/logout", { token });
}

export function getLoginConfig(): Promise<{ authType: string; ssoLoginUrl?: string }> {
  return http.get<{ authType: string; ssoLoginUrl?: string }>("/login/config").then((config) => ({
    ...config,
    authType: config.authType.toUpperCase(),
  }));
}

/** Backend shape for GET /user/info; `name` is mapped to `username` for AuthUser. */
interface UserInfoResponse {
  name: string;
  roles?: UserRoles | string[];
  status?: UserStatus;
  avatar?: string;
}

/** GET /user/info. An explicit token allows validation before publishing the session. */
export function getUserInfo(token?: string, suppressErrorToast = false): Promise<AuthUser> {
  return http.get<UserInfoResponse>("/user/info", { sessionToken: token, suppressErrorToast }).then((u) => ({
    username: u.name,
    roles: Array.isArray(u.roles) ? {} : (u.roles ?? {}),
    legacyWorkspaceAccess: Array.isArray(u.roles) || undefined,
    status: u.status,
    avatar: u.avatar,
  }));
}
