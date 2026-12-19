import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { getJobGroups, LEGACY_DEFINITIONS_ROOT_ID } from "@/api/job";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { findNodeById } from "@/utils/tree";

import { GroupEditModal } from "./GroupEditModal";

interface GroupCreateModalProps {
  open: boolean;
  initialParentId: string;
  onCreated: (parentId: string) => void;
  onClose: () => void;
}

export default function GroupCreateModal({ open, initialParentId, onCreated, onClose }: GroupCreateModalProps) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState<string>();
  const parentId = selectedParentId ?? initialParentId;
  const createGroup = useJobStore((state) => state.createGroup);
  const treeData = useJobStore((state) => state.treeData);
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const { data, isFetching } = useQuery(
    {
      queryKey: queryKeys.definitions.root(workspaceId),
      queryFn: getJobGroups,
      enabled: open && workspaceId != null,
    },
    queryClient,
  );
  const roots = (data ?? treeData).filter(
    (node) => node.kind === "group" && !node.pid && node.id !== LEGACY_DEFINITIONS_ROOT_ID,
  );
  const options = [
    { value: "", label: t("workflow.topLevelFolder") },
    ...roots.map((folder) => ({ value: folder.id, label: folder.name })),
  ];
  const siblings = parentId ? (findNodeById(treeData, parentId)?.children ?? []) : roots;
  const siblingNames = siblings.filter((node) => node.kind === "group").map((node) => node.name);

  const close = () => {
    setSelectedParentId(undefined);
    onClose();
  };

  const save = async (name: string) => {
    setSaving(true);
    try {
      await createGroup(name, parentId);
      onCreated(parentId);
      close();
    } catch {
      // The request interceptor reports API errors; keep the modal open.
    } finally {
      setSaving(false);
    }
  };

  return (
    <GroupEditModal
      open={open}
      mode="create"
      confirmLoading={saving}
      parentFolder={{ value: parentId, options, loading: isFetching, onChange: setSelectedParentId }}
      siblingNames={siblingNames}
      onOk={save}
      onCancel={close}
    />
  );
}
