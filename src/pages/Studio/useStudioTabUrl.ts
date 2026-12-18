import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { STUDIO_PATH, workspacePath } from "@/router/paths";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobTreeNode } from "@/types/job";

import { studioDefinitionPath } from "./definitionLink";

/** Keep the browser URL pointed at the active Studio definition. */
export function useStudioTabUrl(active: JobTreeNode | undefined, ready: boolean): void {
  const location = useLocation();
  const navigate = useNavigate();
  const workspaceId = useWorkspaceStore((state) => state.currentId);

  useEffect(() => {
    if (!ready) return;
    const path =
      active && active.kind !== "group" && active.refId != null && workspaceId != null
        ? studioDefinitionPath({ kind: active.kind, refId: active.refId, workspaceId })
        : workspacePath(workspaceId, STUDIO_PATH);
    if (`${location.pathname}${location.search}` !== path) void navigate(path, { replace: true });
  }, [active, ready, workspaceId, location.pathname, location.search, navigate]);
}
