import { STORAGE_KEYS } from "@/constants/storage";

import { useWorkspaceStore } from "./workspaceStore";

const taskWrites = new Map<string, Promise<unknown>>();

/** Serialize task saves, settings updates, and restores in the active workspace. */
export function writeTask<T>(workspaceId: number | null, taskId: number, save: () => Promise<T>): Promise<T> {
  const key = `${String(workspaceId)}:${String(taskId)}`;
  const token = localStorage.getItem(STORAGE_KEYS.token);
  const { scopeSignal } = useWorkspaceStore.getState();
  const perform = () => {
    if (scopeSignal.aborted || token !== localStorage.getItem(STORAGE_KEYS.token)) {
      throw new Error("The workspace or session changed before the task could be saved");
    }
    return save();
  };
  const write = (taskWrites.get(key) ?? Promise.resolve()).then(perform, perform);
  taskWrites.set(key, write);
  return write.finally(() => {
    if (taskWrites.get(key) === write) taskWrites.delete(key);
  });
}
