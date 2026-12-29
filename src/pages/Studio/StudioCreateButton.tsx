import { PlusOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useAuthPermissions } from "@/stores/authStore";
import { findNodeById, useJobStore } from "@/stores/jobStore";
import { hasPermission } from "@/utils/permission";

import DefinitionCreateDialog from "./DefinitionCreateDialog";
import type { FolderOption } from "./DefinitionFolderSelect";

function selectedFolder() {
  const { selectedNode, treeData } = useJobStore.getState();
  const group = selectedNode?.kind === "group" ? selectedNode : findNodeById(treeData, selectedNode?.pid ?? "");
  return group?.kind === "group" ? { value: group.id, label: group.name } : undefined;
}

export default function StudioCreateButton() {
  const { t } = useTranslation();
  const canCreate = hasPermission(useAuthPermissions(), "TASK_EDIT");
  const [request, setRequest] = useState<{ folder: FolderOption | undefined }>();
  if (!canCreate) return null;
  const label = t("workflow.newTask");
  return (
    <>
      <Button
        type="text"
        size="small"
        className="studio-create-trigger"
        icon={<PlusOutlined aria-hidden />}
        aria-label={label}
        aria-haspopup="dialog"
        title={label}
        onClick={() => {
          setRequest({ folder: selectedFolder() });
        }}
      />
      {request && (
        <DefinitionCreateDialog
          folder={request.folder}
          onClose={() => {
            setRequest(undefined);
          }}
        />
      )}
    </>
  );
}
