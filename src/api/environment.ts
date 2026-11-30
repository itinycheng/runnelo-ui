import { getConfiguredEnvironmentIdentity } from "@/config";
import { http } from "@/utils/request";

export interface EnvironmentIdentity {
  label: string;
  color: string;
  showLabel: boolean;
  header: boolean;
  watermark: boolean;
}

type EnvironmentIdentityResponse = Omit<EnvironmentIdentity, "showLabel">;

export async function getEnvironmentIdentity(): Promise<EnvironmentIdentity | null> {
  const configured = getConfiguredEnvironmentIdentity();
  if (configured) return configured;

  const identity = await http.get<EnvironmentIdentityResponse | null>("/ui/environment", { suppressErrorToast: true });
  // The backend's header flag controls both visual cues in its response.
  return identity && { ...identity, showLabel: identity.header };
}
