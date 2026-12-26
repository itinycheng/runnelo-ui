import type { Status } from "@/constants/enums";

export type WorkspaceStatus = Status;

export interface Workspace {
  id: number;
  name: string;
  description?: string;
  status: WorkspaceStatus;
  type?: "PERSONAL" | "SHARED";
  ownerId?: number | null;
  config?: { workers?: number[] | null } | null;
  /** The system default workspace — its display name is localized instead of using `name`. */
  isDefault?: boolean;
  createTime: string;
}
