import { Alert, Button, Flex, Spin } from "antd";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { CanvasTaskRunContext } from "@/api/taskRun";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobInfo } from "@/types/entities";

import TaskEditor from "./TaskEditor";

type LoadResult = { key: string; task: JobInfo | null } | { key: string; failed: true };

interface JobFormProps {
  nodeId: string;
  initialDraft?: JobInfo | undefined;
  fixedWorkflow?: boolean;
  canvasRunContext?: CanvasTaskRunContext;
  onSaved?: (task: JobInfo) => void;
  parametersOpen?: boolean;
  onCloseParameters?: () => void;
  settingsPanelOpen?: boolean;
  onTaskPanelOpen?: () => void;
  onCloseSaveFailed?: () => void;
}

export default function JobForm({
  nodeId,
  initialDraft,
  fixedWorkflow,
  canvasRunContext,
  onSaved,
  parametersOpen,
  onCloseParameters,
  settingsPanelOpen,
  onTaskPanelOpen,
  onCloseSaveFailed,
}: JobFormProps) {
  const { t } = useTranslation();
  const loadJobInfo = useJobStore((state) => state.loadJobInfo);
  const saveJobInfo = useJobStore((state) => state.saveJobInfo);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult>();
  const key = JSON.stringify([nodeId, attempt]);

  useEffect(() => {
    if (initialDraft) return;
    let alive = true;
    void loadJobInfo(nodeId).then(
      (task) => {
        if (alive) setResult({ key, task });
      },
      () => {
        if (alive) setResult({ key, failed: true });
      },
    );
    return () => {
      alive = false;
    };
  }, [key, nodeId, loadJobInfo, initialDraft]);

  if (!initialDraft && result?.key !== key) {
    return (
      <Flex align="center" justify="center" style={{ height: "100%" }}>
        <Spin />
      </Flex>
    );
  }
  if (!initialDraft && result && "failed" in result) {
    return (
      <Alert
        type="error"
        showIcon
        title={t("taskForm.loadFailed")}
        action={
          <Button
            onClick={() => {
              setAttempt((count) => count + 1);
            }}
          >
            {t("common.retry")}
          </Button>
        }
      />
    );
  }
  return (
    <TaskEditor
      key={key}
      initialTask={initialDraft ?? (result && "task" in result ? result.task : null)}
      draftId={initialDraft ? nodeId : undefined}
      fixedWorkflow={fixedWorkflow}
      canvasRunContext={canvasRunContext}
      saveTask={async (task) => {
        const workspaceId = useWorkspaceStore.getState().currentId;
        const saved = await saveJobInfo(nodeId, task);
        if (workspaceId === useWorkspaceStore.getState().currentId) onSaved?.(saved);
        return saved;
      }}
      parametersOpen={parametersOpen}
      onCloseParameters={onCloseParameters}
      settingsPanelOpen={settingsPanelOpen}
      onTaskPanelOpen={onTaskPanelOpen}
      onCloseSaveFailed={onCloseSaveFailed}
    />
  );
}
