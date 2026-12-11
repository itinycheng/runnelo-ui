import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App } from "antd";
import { useTranslation } from "react-i18next";

import { killFlowRun } from "@/api/run";
import { useWorkspaceStore } from "@/stores/workspaceStore";

export function useKillFlowRun() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceStore((state) => state.currentId);

  return useMutation({
    mutationFn: killFlowRun,
    onSuccess: async () => {
      void message.success(t("runs.killSent"));
      await queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "runs"] });
    },
  });
}
