import type { Role } from "@/constants/enums";

export interface WorkspaceRoleEntry {
  workspaceId?: number;
  role?: Role;
}

export function buildWorkspaceRoles(entries: WorkspaceRoleEntry[] | undefined, sharedIds: ReadonlySet<number>) {
  return Object.fromEntries(
    (entries ?? [])
      .filter(
        (entry): entry is Required<WorkspaceRoleEntry> =>
          entry.workspaceId != null && sharedIds.has(entry.workspaceId) && entry.role != null,
      )
      .map(({ workspaceId, role }) => [workspaceId, role]),
  );
}

export function buildWorkspaceRolePatch(
  stored: Record<number, Role>,
  edited: Record<number, Role>,
  sharedIds: ReadonlySet<number>,
): Record<number, Role | null> {
  return Object.fromEntries(
    [...sharedIds].filter((id) => stored[id] !== edited[id]).map((id) => [id, edited[id] ?? null]),
  );
}
