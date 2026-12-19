import { LEGACY_DEFINITIONS_ROOT_ID } from "@/api/job";
import { useJobStore } from "@/stores/jobStore";
import type { JobTreeNode } from "@/types/job";
import { findNodeById } from "@/utils/tree";

import { GroupEditModal } from "./GroupEditModal";

/** Names of a node's same-level groups (excluding itself), for duplicate checks. */
function groupSiblingNames(treeData: JobTreeNode[], node: JobTreeNode): string[] {
  const siblings = node.pid ? (findNodeById(treeData, node.pid)?.children ?? []) : treeData;
  return siblings
    .filter((item) => item.kind === "group" && item.id !== node.id && item.id !== LEGACY_DEFINITIONS_ROOT_ID)
    .map((item) => item.name);
}

/** Rename modal for a group node; reads the store so JobTree only holds the target. */
export default function GroupRenameModal({ node, onClose }: { node: JobTreeNode | null; onClose: () => void }) {
  const treeData = useJobStore((s) => s.treeData);
  const renameNode = useJobStore((s) => s.renameNode);
  return (
    <GroupEditModal
      open={node !== null}
      mode="rename"
      initialName={node?.name}
      siblingNames={node ? groupSiblingNames(treeData, node) : undefined}
      onOk={(name) => {
        if (node) void renameNode(node, name);
        onClose();
      }}
      onCancel={onClose}
    />
  );
}
