import { create } from "zustand";

import type { JobInfo } from "@/types/entities";

interface TaskDraft {
  values: JobInfo;
  baseline: string | undefined;
  baselineValues?: JobInfo | undefined;
  saving: boolean;
  saved?: JobInfo;
}

interface TaskDraftState {
  drafts: Partial<Record<string, TaskDraft>>;
}

export const useTaskDraftStore = create<TaskDraftState>(() => ({ drafts: {} }));

export function taskDraftKey(workspaceId: number | null, taskId: number): string {
  return `${String(workspaceId)}:${String(taskId)}`;
}

export function updateTaskDraft(key: string, update: (current?: TaskDraft) => TaskDraft | undefined) {
  useTaskDraftStore.setState((state) => {
    const draft = update(state.drafts[key]);
    if (draft === state.drafts[key]) return state;
    const { [key]: _previous, ...drafts } = state.drafts;
    if (draft) drafts[key] = draft;
    return { drafts };
  });
}
