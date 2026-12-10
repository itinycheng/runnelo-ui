import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import { http } from "@/utils/request";
import type { ShareCardSummary } from "@/types/shareCard";

/** Preview-only transport until the backend defines a public summary contract. */
export function getShareCardPreview(kind: "task" | "workflow", refId: number, workspaceId: number) {
  if (!USE_MOCK_DEFINITION_GROUPS) return Promise.reject(new Error("Share card preview requires mock mode"));
  return http.get<ShareCardSummary>(`/share-preview/${kind}/${String(refId)}`, {
    params: { workspaceId },
    suppressErrorToast: true,
  });
}
