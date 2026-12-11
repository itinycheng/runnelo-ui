import { Button, Popconfirm } from "antd";
import { useTranslation } from "react-i18next";

import { useAuthPermissions } from "@/stores/authStore";
import type { FlowRun } from "@/types/run";
import { hasPermission } from "@/utils/permission";

import { execIsRunning } from "./runStatus";

interface RunKillButtonProps {
  run: Pick<FlowRun, "id" | "name" | "status">;
  onKill: (id: string) => void;
  compact?: boolean;
  loading?: boolean;
}

export function RunKillButton({ run, onKill, compact, loading }: RunKillButtonProps) {
  const { t } = useTranslation();
  const canExecute = hasPermission(useAuthPermissions(), "TASK_EXEC");
  if (!canExecute || !execIsRunning(run.status)) return null;

  return (
    <Popconfirm
      title={t("runs.killConfirm")}
      onConfirm={() => {
        onKill(run.id);
      }}
      okText={t(compact === true ? "common.ok" : "runs.killAction")}
      cancelText={t("common.cancel")}
      {...(compact === true ? {} : { description: `${run.name} · #${run.id}`, okButtonProps: { danger: true } })}
    >
      <Button
        type={compact === true ? "link" : "default"}
        size={compact === true ? "small" : "middle"}
        style={compact === true ? { paddingInline: 4 } : undefined}
        danger
        {...(loading === undefined ? {} : { loading: loading })}
        disabled={run.status === "KILLING"}
      >
        {t(compact === true ? "runs.killAction" : "runs.terminateRun")}
      </Button>
    </Popconfirm>
  );
}
