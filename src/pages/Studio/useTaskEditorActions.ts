import type { FormInstance } from "antd";
import type { MessageInstance } from "antd/es/message/interface";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { queryKeys } from "@/api/queryKeys";
import { type CanvasTaskRunContext, resolveTaskRunTarget, submitTaskRun, TaskRunUnavailable } from "@/api/taskRun";
import { queryClient } from "@/app/queryClient";
import { readAllFormValues } from "@/components/form/readAllFormValues";
import { isValidTaskConfig } from "@/pages/Studio/tasks/validateTaskConfig";
import { useAuthPermissions } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobInfo } from "@/types/entities";
import { hasPermission } from "@/utils/permission";

import { taskFingerprint, taskPayload } from "./taskPayload";
import type { useSharedTaskDraft } from "./useSharedTaskDraft";

interface TaskActionsOptions {
  form: FormInstance<JobInfo>;
  shared: ReturnType<typeof useSharedTaskDraft>;
  saveTask: (task: JobInfo) => Promise<JobInfo>;
  canvas?: CanvasTaskRunContext | undefined;
  messageApi: MessageInstance;
  onInvalid: () => void;
}

type Action = "save" | "run";

function useTaskActionPermissions(shared: TaskActionsOptions["shared"], canvas?: CanvasTaskRunContext) {
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const permissions = useAuthPermissions();
  const canSave = hasPermission(permissions, "TASK_EDIT");
  const canRun = hasPermission(permissions, "TASK_EXEC");
  return {
    workspaceId,
    canSave,
    runDisabledReason:
      workspaceId == null || !canRun || (shared.dirty && !canSave)
        ? "runPermission"
        : shared.taskId == null || canvas?.pendingPlacement === true
          ? "runNeedsPlacement"
          : undefined,
  } as const;
}

async function readValidatedTask(form: FormInstance<JobInfo>, onInvalid: () => void, onInvalidConfig: () => void) {
  try {
    await form.validateFields();
  } catch {
    onInvalid();
    return null;
  }
  const values = readAllFormValues(form);
  if (isValidTaskConfig(values.type, values.config)) return taskPayload(values);
  onInvalidConfig();
  return null;
}

export function useTaskEditorActions({ form, shared, saveTask, canvas, messageApi, onInvalid }: TaskActionsOptions) {
  const { t } = useTranslation();
  const { workspaceId, canSave, runDisabledReason } = useTaskActionPermissions(shared, canvas);
  const [activeAction, setActiveAction] = useState<Action>();
  const [submission, setSubmission] = useState<{ sequence: number; snapshot: JobInfo }>();
  const inFlight = useRef(false);
  const inWorkspace = () => workspaceId === useWorkspaceStore.getState().currentId;
  const getSnapshot = () => taskPayload(readAllFormValues(form));

  const persist = async (submitted: JobInfo, action: Action) => {
    try {
      const saved = await saveTask(submitted);
      shared.finishSave(saved, submitted, action === "run");
      if (action === "save" && inWorkspace()) void messageApi.success(t("common.saveSuccess"));
      return saved;
    } catch {
      if (action === "run" && inWorkspace()) void messageApi.error(t("taskEditor.saveBeforeRunFailed"));
      return undefined;
    }
  };

  const run = async (submitted: JobInfo, dirty: boolean) => {
    try {
      const target = await resolveTaskRunTarget(submitted, canvas);
      if (!inWorkspace()) return;
      const saved = dirty ? await persist(submitted, "run") : submitted;
      if (!saved || !inWorkspace()) return;
      if (saved.id !== submitted.id || saved.flowId !== target.flowId)
        throw new TaskRunUnavailable("runNeedsPlacement");
      await submitTaskRun(target);
      if (!inWorkspace() || saved.id == null) return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.runs.task(workspaceId, saved.id) });
      setSubmission((current) => ({ sequence: (current?.sequence ?? 0) + 1, snapshot: submitted }));
    } catch (error) {
      if (!inWorkspace()) return;
      void messageApi.error(
        t(error instanceof TaskRunUnavailable ? `taskEditor.${error.reason}` : "taskEditor.runFailed"),
      );
    }
  };

  const perform = async (action: Action, dirty: boolean) => {
    const onInvalidConfig = () => void messageApi.error(t("taskEditor.invalidTaskConfig"));
    const submitted = dirty ? await readValidatedTask(form, onInvalid, onInvalidConfig) : getSnapshot();
    if (submitted === null || !inWorkspace()) return false;
    if (action === "run") return run(submitted, dirty).then(() => false);
    const saved = await persist(submitted, action);
    return saved?.id != null && inWorkspace() && taskFingerprint(getSnapshot()) === taskFingerprint(submitted);
  };

  const apply = async (action: Action) => {
    if (inFlight.current || !inWorkspace()) return false;
    const dirty = shared.readBaseline() !== taskFingerprint(getSnapshot());
    if (action === "run" ? runDisabledReason !== undefined || (dirty && !canSave) : !canSave) return false;
    if (action === "save" && !dirty) {
      void messageApi.info(t("taskForm.noChanges"));
      return true;
    }
    if (!shared.beginSave()) return false;
    inFlight.current = true;
    setActiveAction(action);
    try {
      return await perform(action, dirty);
    } finally {
      shared.finishSave();
      inFlight.current = false;
      setActiveAction(undefined);
    }
  };

  return {
    toolbarActions: {
      saving: activeAction === "save",
      running: activeAction === "run",
      busy: shared.savingElsewhere || Boolean(activeAction),
      canSave,
      runDisabledReason,
      onSave: () => void apply("save"),
      onRun: () => void apply("run"),
    },
    submission,
    workspaceId,
    save: () => apply("save"),
  };
}
