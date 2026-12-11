import type { FormInstance } from "antd";
import { useEffect, useState } from "react";

import { readAllFormValues } from "@/components/form/readAllFormValues";
import { taskDraftKey, updateTaskDraft, useTaskDraftStore } from "@/stores/taskDraftStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobInfo } from "@/types/entities";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { taskFingerprint, taskPayload } from "./taskPayload";

function resolveDraftKey(workspaceId: number | null, taskId: number | undefined, draftId: string | undefined) {
  if (taskId != null) return taskDraftKey(workspaceId, taskId);
  return isNonEmptyString(draftId) ? `${String(workspaceId)}:draft:${draftId}` : undefined;
}

/** A persisted task may be open in several places, each with its own Form instance. */
export function useSharedTaskDraft(form: FormInstance<JobInfo>, initialTask: JobInfo | null, draftId?: string) {
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const [taskId, setTaskId] = useState(initialTask?.id);
  const key = resolveDraftKey(workspaceId, taskId, draftId);
  const [initialValues] = useState(() => resolveInitialValues(key, initialTask));
  const entry = useTaskDraftStore((state) => (key === undefined ? undefined : state.drafts[key]));
  const { baseline, baselineValues, dirty } = taskBaseline(entry, initialTask);

  useEffect(() => {
    if (initialTask?.id == null) return;
    const initialKey = taskDraftKey(workspaceId, initialTask.id);
    const values = taskPayload(initialTask);
    updateTaskDraft(initialKey, (current) => {
      if (!current || current.saving || taskFingerprint(current.values) !== current.baseline) return current;
      return { ...current, values, baselineValues: values, baseline: taskFingerprint(values) };
    });
  }, [initialTask, workspaceId]);

  useEffect(() => {
    const latest = readDraft(key);
    if (!latest) return;
    const values = readAllFormValues(form);
    if (values.status === latest.values.status && currentFingerprint(values) === currentFingerprint(latest.values))
      return;
    // Replace each top-level field. A deep merge can retain old type-specific keys.
    form.setFields(Object.entries<unknown>({ ...latest.values }).map(([name, value]) => ({ name, value })));
  }, [form, entry, key]);

  const publish = () => {
    if (!isNonEmptyString(key)) return;
    const values = taskPayload(readAllFormValues(form));
    updateTaskDraft(key, (current) => ({
      baseline,
      baselineValues,
      ...current,
      saving: current?.saving ?? false,
      values,
    }));
  };

  const beginSave = () => {
    if (!isNonEmptyString(key)) return true;
    if (useTaskDraftStore.getState().drafts[key]?.saving === true) return false;
    const values = taskPayload(readAllFormValues(form));
    updateTaskDraft(key, (current) => ({ baseline, baselineValues, ...current, values, saving: true }));
    return true;
  };

  const finishSave = (saved?: JobInfo, submitted?: JobInfo, keepLocked = false) => {
    if (workspaceId !== useWorkspaceStore.getState().currentId) return;
    if (!saved || !submitted || saved.id == null) {
      if (isNonEmptyString(key)) updateTaskDraft(key, (current) => current && { ...current, saving: false });
      return;
    }
    const savedKey = taskDraftKey(workspaceId, saved.id);
    const latest = readDraft(key)?.values;
    const values = latest ?? taskPayload(readAllFormValues(form));
    form.setFields([
      { name: "id", value: saved.id },
      { name: "status", value: saved.status },
    ]);
    setTaskId(saved.id);
    if (isNonEmptyString(key) && key !== savedKey) updateTaskDraft(key, () => undefined);
    updateTaskDraft(savedKey, () => ({
      values: { ...values, id: saved.id, status: saved.status },
      baseline: taskFingerprint(submitted),
      baselineValues: { ...submitted, id: saved.id, status: saved.status },
      saving: keepLocked,
      saved,
    }));
  };

  return {
    taskId,
    initialValues,
    readBaseline: () => readDraft(key)?.baseline ?? baseline,
    dirty,
    savingElsewhere: entry?.saving ?? false,
    publish,
    beginSave,
    finishSave,
    discard: () => {
      discardDraft(key);
    },
  };
}

function readDraft(key?: string) {
  return isNonEmptyString(key) ? useTaskDraftStore.getState().drafts[key] : undefined;
}

function taskBaseline(entry: ReturnType<typeof readDraft>, task: JobInfo | null) {
  const values = task?.id == null ? undefined : taskPayload(task);
  const baseline = entry?.baseline ?? (values && taskFingerprint(values));
  return {
    baseline,
    baselineValues: entry?.baselineValues ?? values,
    dirty: !isNonEmptyString(baseline) || Boolean(entry && taskFingerprint(entry.values) !== baseline),
  };
}

function discardDraft(key?: string) {
  if (!isNonEmptyString(key)) return;
  updateTaskDraft(key, (current) => {
    if (current?.saving === true) return current;
    return current?.baselineValues && { ...current, values: current.baselineValues };
  });
}

function currentFingerprint(values: JobInfo) {
  return taskFingerprint(taskPayload(values));
}

function resolveInitialValues(key: string | undefined, task: JobInfo | null) {
  const entry = readDraft(key);
  if (entry && (entry.saving || taskFingerprint(entry.values) !== entry.baseline)) return entry.values;
  return task ? taskPayload(task) : entry?.values;
}
