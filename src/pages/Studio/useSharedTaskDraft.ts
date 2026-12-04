import { useEffect, useState } from "react";
import { Form } from "antd";
import type { FormInstance } from "antd";
import type { JobInfo } from "@/types/entities";
import { taskDraftKey, updateTaskDraft, useTaskDraftStore } from "@/stores/taskDraftStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { taskFingerprint, taskPayload } from "./taskPayload";

/** A persisted task may be open in several places, each with its own Form instance. */
export function useSharedTaskDraft(form: FormInstance<JobInfo>, initialTask: JobInfo | null, draftId?: string) {
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const [taskId, setTaskId] = useState(initialTask?.id);
  const key = taskId == null ? draftId && `${workspaceId}:draft:${draftId}` : taskDraftKey(workspaceId, taskId);
  const [initialValues] = useState(() => resolveInitialValues(key, initialTask));
  const localBaseline = initialTask?.id == null ? undefined : taskFingerprint(taskPayload(initialTask));
  const entry = useTaskDraftStore((state) => (key === undefined ? undefined : state.drafts[key]));
  const baseline = entry?.baseline ?? localBaseline;
  const watched = Form.useWatch(currentFingerprint, { form, preserve: true });
  const dirty = !baseline || watched !== baseline;

  useEffect(() => {
    if (initialTask?.id == null) return;
    const initialKey = taskDraftKey(workspaceId, initialTask.id);
    const values = taskPayload(initialTask);
    updateTaskDraft(initialKey, (current) => {
      if (!current || current.saving || taskFingerprint(current.values) !== current.baseline) return current;
      return { ...current, values, baseline: taskFingerprint(values) };
    });
  }, [initialTask, workspaceId]);

  useEffect(() => {
    const latest = key ? useTaskDraftStore.getState().drafts[key] : undefined;
    if (!latest) return;
    const values = form.getFieldsValue(true);
    if (values.status === latest.values.status && currentFingerprint(values) === currentFingerprint(latest.values))
      return;
    // Replace each top-level field. A deep merge can retain old type-specific keys.
    form.setFields(Object.entries(latest.values).map(([name, value]) => ({ name, value })));
  }, [form, entry, key]);

  const publish = () => {
    if (!key) return;
    const values = taskPayload(form.getFieldsValue(true));
    updateTaskDraft(key, (current) => ({ ...current, baseline, saving: current?.saving ?? false, values }));
  };

  const beginSave = () => {
    if (!key) return true;
    if (useTaskDraftStore.getState().drafts[key]?.saving) return false;
    const values = taskPayload(form.getFieldsValue(true));
    updateTaskDraft(key, (current) => ({ ...current, values, baseline, saving: true }));
    return true;
  };

  const finishSave = (saved?: JobInfo, submitted?: JobInfo, keepLocked = false) => {
    if (workspaceId !== useWorkspaceStore.getState().currentId) return;
    if (!saved || !submitted || saved.id == null) {
      if (key) updateTaskDraft(key, (current) => current && { ...current, saving: false });
      return;
    }
    const savedKey = taskDraftKey(workspaceId, saved.id);
    const latest = key ? useTaskDraftStore.getState().drafts[key]?.values : undefined;
    const values = latest ?? taskPayload(form.getFieldsValue(true));
    form.setFields([
      { name: "id", value: saved.id },
      { name: "status", value: saved.status },
    ]);
    setTaskId(saved.id);
    if (key && key !== savedKey) updateTaskDraft(key, () => undefined);
    updateTaskDraft(savedKey, () => ({
      values: { ...values, id: saved.id, status: saved.status },
      baseline: taskFingerprint(submitted),
      saving: keepLocked,
      saved,
    }));
  };

  return {
    taskId,
    initialValues,
    baseline,
    dirty,
    savingElsewhere: entry?.saving ?? false,
    publish,
    beginSave,
    finishSave,
  };
}

function currentFingerprint(values: JobInfo) {
  return taskFingerprint(taskPayload(values));
}

function resolveInitialValues(key: string | undefined, task: JobInfo | null) {
  const entry = key ? useTaskDraftStore.getState().drafts[key] : undefined;
  if (entry && (entry.saving || taskFingerprint(entry.values) !== entry.baseline)) return entry.values;
  return task ? taskPayload(task) : entry?.values;
}
