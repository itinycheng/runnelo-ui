import { AUTH_TYPES, type AuthType } from "@/constants/enums";
import type { AuthUser, LoginRequest } from "@/types/auth";
import type { UserRoles } from "@/types/entities";
import { http } from "@/utils/request";

export interface LoginConfig {
  authType: AuthType;
  ssoLoginUrl: string;
}

export interface LoginResult {
  token: string;
  workspaceId: number | null;
}

export function login(data: LoginRequest): Promise<LoginResult> {
  return http.post<LoginResult>("/login", data, { sessionToken: null, suppressErrorToast: true });
}

export function logout(token: string): Promise<{ redirectUrl?: string }> {
  return http.post<{ redirectUrl?: string }>("/logout", { token }, { sessionToken: token });
}

export async function getLoginConfig(): Promise<LoginConfig> {
  const config = await http.get<{ authType: string; ssoLoginUrl: string }>("/login/config", { sessionToken: null });
  const authType = config.authType.toUpperCase();
  if (!AUTH_TYPES.includes(authType as AuthType)) {
    throw new Error(`Invalid auth type: ${config.authType}`);
  }
  return { ...config, authType: authType as AuthType };
}

interface UserInfo {
  name: string;
  roles?: UserRoles;
  avatar?: string | null;
}

export async function getUserInfo(token?: string, suppressErrorToast = false): Promise<AuthUser> {
  const user = await http.get<UserInfo>("/user/info", { sessionToken: token, suppressErrorToast, unscoped: true });
  return {
    username: user.name,
    roles: user.roles ?? {},
    avatar: user.avatar ?? null,
  };
}
