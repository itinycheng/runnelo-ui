import type { MessageInstance } from "antd/es/message/interface";
import type { TFunction } from "i18next";

import { SHARE_CARD_PATH, workspacePath } from "@/router/paths";
import type { JobTreeNode } from "@/types/job";

export async function copyShareCardLink(
  node: JobTreeNode,
  workspaceId: number,
  messageApi: MessageInstance,
  t: TFunction,
) {
  if (node.kind === "group" || node.refId == null) return;
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = workspacePath(workspaceId, `${SHARE_CARD_PATH}/${node.kind}/${String(node.refId)}`);
  try {
    await navigator.clipboard.writeText(url.href);
    void messageApi.success(t("shareCard.shareLinkCopied"));
  } catch {
    void messageApi.error(t("definitions.copyFailed"));
  }
}
