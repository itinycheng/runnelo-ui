import type { MessageInstance } from "antd/es/message/interface";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { hasDefinitionFilters } from "@/api/job";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { DefinitionSearchFilters, JobTreeNode, WorkflowLifecycleStatus } from "@/types/job";

const STATUS_ACTION: Record<string, WorkflowLifecycleStatus> = {
  online: "ONLINE",
  offline: "OFFLINE",
  startSchedule: "SCHEDULING",
  stopSchedule: "ONLINE",
};

async function restoreFromExplorer(node: JobTreeNode, filters: RefObject<DefinitionSearchFilters | null>) {
  const { currentId, scopeSignal } = useWorkspaceStore.getState();
  const isCurrent = () => !scopeSignal.aborted;
  await useJobStore.getState().restoreNode(node);
  if (!isCurrent()) return false;
  await queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(currentId) });
  if (!isCurrent()) return false;
  const current = filters.current;
  if (current && hasDefinitionFilters(current)) await useJobStore.getState().searchTree(current);
  else if (current) await useJobStore.getState().fetchTree();
  return isCurrent();
}

/** Lifecycle actions (run-once, status transitions, copy) + tag edit modal for definition nodes. */
export function useDefinitionLifecycle(messageApi: MessageInstance, filters: DefinitionSearchFilters) {
  const { t } = useTranslation();
  const runOnce = useJobStore((s) => s.runOnce);
  const setLifecycleStatus = useJobStore((s) => s.setLifecycleStatus);
  const copyDefinition = useJobStore((s) => s.copyDefinition);
  const setNodeTags = useJobStore((s) => s.setNodeTags);

  const [tagNode, setTagNode] = useState<JobTreeNode | null>(null);
  const [saving, setSaving] = useState(false);
  const activeFilters = useRef<DefinitionSearchFilters | null>(filters);
  useEffect(() => {
    activeFilters.current = filters;
    return () => {
      activeFilters.current = null;
    };
  }, [filters]);

  const handleLifecycle = useCallback(
    async (key: string, node: JobTreeNode) => {
      const status = Object.hasOwn(STATUS_ACTION, key) ? STATUS_ACTION[key] : undefined;
      try {
        if (key === "runOnce") {
          const flowRunId = await runOnce(node.id);
          void messageApi.success(t("definitions.runTriggered", { id: flowRunId }));
        } else if (status !== undefined) {
          await setLifecycleStatus(node.id, status);
          void messageApi.success(t("common.actionSuccess"));
        } else if (key === "copy") {
          await copyDefinition(node.id);
          void messageApi.success(t("definitions.copySuccess"));
        } else if (key === "restore") {
          if (await restoreFromExplorer(node, activeFilters)) void messageApi.success(t("sider.restored"));
        } else if (key === "editTags") {
          setTagNode(node);
        }
      } catch {
        // handled by the global interceptor toast
      }
    },
    [runOnce, setLifecycleStatus, copyDefinition, messageApi, t],
  );

  const saveTags = useCallback(
    async (tags: string[]) => {
      if (!tagNode) return;
      setSaving(true);
      try {
        await setNodeTags(tagNode.id, tags);
        void messageApi.success(t("definitions.tagsUpdated"));
        setTagNode(null);
      } catch {
        // handled by the global interceptor toast
      } finally {
        setSaving(false);
      }
    },
    [tagNode, setNodeTags, messageApi, t],
  );

  return {
    handleLifecycle,
    tagNode,
    saving,
    closeTag: () => {
      setTagNode(null);
    },
    saveTags,
  };
}
