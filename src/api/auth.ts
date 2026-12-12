import type { AxiosRequestConfig } from "axios";

import type { UserStatus } from "@/constants/enums";
import type { AuthUser } from "@/types/auth";
import type { UserRoles } from "@/types/entities";
import { http } from "@/utils/request";

export const AUTH_TYPES = ["LOCAL", "OIDC", "CAS"] as const;
export type AuthType = (typeof AUTH_TYPES)[number];

export interface LoginRequest {
  username?: string;
  password?: string;
  ticket?: string;
  code?: string;
  state?: string;
  workspaceId?: number;
}

export interface LoginConfig {
  authType: AuthType;
  ssoLoginUrl: string;
}

export interface LoginResponse {
  token: string;
  workspaceId: number | null;
}

const loginRequestConfig = { sessionToken: null, suppressErrorToast: true } satisfies AxiosRequestConfig;
export function login(data: LoginRequest): Promise<LoginResponse> {
  return http.post<LoginResponse>("/login", data, loginRequestConfig);
}

export function logout(token: string): Promise<{ redirectUrl?: string }> {
  return http.post<{ redirectUrl?: string }>("/logout", { token });
}

export async function getLoginConfig(): Promise<LoginConfig> {
  const config = await http.get<{ authType: string; ssoLoginUrl: string }>("/login/config");
  const authType = config.authType.toUpperCase();
  if (!AUTH_TYPES.includes(authType as AuthType)) {
    throw new Error(`Invalid auth type: ${config.authType}`);
  }
  return { ...config, authType: authType as AuthType };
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
