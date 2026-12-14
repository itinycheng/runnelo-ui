import type { MessageInstance } from "antd/es/message/interface";
import type { TFunction } from "i18next";

import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import type { JobTreeNode } from "@/types/job";

export function buildDeleteContent(node: JobTreeNode, t: TFunction): string {
  if (node.kind === "group") {
    if (!USE_MOCK_DEFINITION_GROUPS) return t("workflow.confirmDeleteFolder", { name: node.name });
    const count = node.children?.length ?? 0;
    return count > 0
      ? t("workflow.confirmDeleteGroup", { name: node.name, count })
      : t("workflow.confirmDeleteGroupEmpty", { name: node.name });
  }
  return node.kind === "task"
    ? t("workflow.confirmDeleteTask", { name: node.name })
    : t("workflow.confirmDeleteWorkflow", { name: node.name });
}

/** The backend refuses to delete a folder that still holds folders or workflows. */
export function groupNotEmpty(node: JobTreeNode): boolean {
  return (
    node.kind === "group" && !USE_MOCK_DEFINITION_GROUPS && node.children !== undefined && node.children.length > 0
  );
}

/**
 * Persists a node delete and toasts success — but never success on failure. `deleteNode`
 * calls the backend before mutating local state, so an await + try/catch here
 * is required: a fire-and-forget call would show "Deleted" even when the
 * backend rejected the request and the node is still present in the tree.
 * The failure toast itself comes from the global http interceptor; the catch
 * here only swallows the rejection so it doesn't fall through to the success toast.
 * Kept in its own module (rather than inline in JobTree.tsx) so it can be
 * unit-tested directly without going through antd's static `Modal.confirm`.
 */
export async function performDelete(
  node: JobTreeNode,
  deleteNode: (node: JobTreeNode) => Promise<void>,
  messageApi: MessageInstance,
  t: TFunction,
): Promise<void> {
  try {
    await deleteNode(node);
    void messageApi.success(t("workflow.deleted"));
  } catch {
    // handled by the global interceptor toast
  }
}
