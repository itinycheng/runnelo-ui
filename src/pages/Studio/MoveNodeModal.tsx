import type { MessageInstance } from "antd/es/message/interface";
import { useTranslation } from "react-i18next";

import { moveTreeNode } from "@/api/job";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobTreeNode } from "@/types/job";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { findNodeById } from "@/utils/tree";

import MoveDefinitionModal from "./MoveDefinitionModal";

interface MoveNodeModalProps {
  node: JobTreeNode | null;
  messageApi: MessageInstance;
  onClose: () => void;
}

/** Move a workflow to another folder; the modal preselects the current parent. */
export default function MoveNodeModal({ node, messageApi, onClose }: MoveNodeModalProps) {
  const { t } = useTranslation();
  const treeData = useJobStore((s) => s.treeData);
  const fetchTree = useJobStore((s) => s.fetchTree);
  const workspaceId = useWorkspaceStore((s) => s.currentId);
  const parentName = isNonEmptyString(node?.pid) ? findNodeById(treeData, node.pid)?.name : undefined;
  const current = node ? { value: node.pid, label: parentName ?? node.pid } : undefined;
  const close = () => {
    onClose();
  };
  return (
    <MoveDefinitionModal
      open={node !== null}
      current={current}
      onOk={async (folder) => {
        if (!node) return;
        const moved = await moveTreeNode(node.id, folder.value);
        if (!moved) {
          void messageApi.warning(t("definitions.moveFailed"));
          return;
        }
        await queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(workspaceId) });
        await fetchTree();
        void messageApi.success(t("definitions.moveSuccess"));
        close();
      }}
      onCancel={close}
    />
  );
}
