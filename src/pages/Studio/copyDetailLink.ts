import type { TFunction } from "i18next";
import type { MessageInstance } from "antd/es/message/interface";
import type { JobTreeNode } from "@/types/job";
import { studioDefinitionUrl } from "./definitionLink";

export async function copyDetailLink(
  node: JobTreeNode,
  workspaceId: number | null,
  messageApi: MessageInstance,
  t: TFunction,
): Promise<void> {
  if (node.kind === "group" || node.refId == null || workspaceId == null || !navigator.clipboard?.writeText) {
    void messageApi.error(t("definitions.detailLinkCopyFailed"));
    return;
  }
  const url = studioDefinitionUrl({ kind: node.kind, refId: node.refId, workspaceId }, window.location.href);
  try {
    await navigator.clipboard.writeText(url);
    void messageApi.success(t("definitions.detailLinkCopied"));
  } catch {
    void messageApi.error(t("definitions.detailLinkCopyFailed"));
  }
}
