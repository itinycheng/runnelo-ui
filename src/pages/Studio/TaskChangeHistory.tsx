import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Collapse, Empty, Flex, Pagination, Spin, Typography } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { queryKeys } from "@/api/queryKeys";
import { getTaskChangeHistory } from "@/api/taskHistory";
import { queryClient } from "@/app/queryClient";
import { useAuthPermissions } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { AuditLog } from "@/types/admin";
import { hasPermission } from "@/utils/permission";

function HistoryRowLabel({ row }: { row: AuditLog }) {
  const { t } = useTranslation();
  return (
    <Flex vertical>
      <Typography.Text>
        {t(row.action === "INSERT" ? "studioHistory.created" : "studioHistory.updated")}
      </Typography.Text>
      <Typography.Text type="secondary" className="app-meta-text">
        {[row.operateTime, t("studioHistory.operator", { operator: row.operator })].filter(Boolean).join(" · ")}
      </Typography.Text>
    </Flex>
  );
}

function TaskHistoryPage({ workspaceId, taskId }: { workspaceId: number; taskId: number }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const query = useQuery(
    {
      queryKey: queryKeys.definitions.taskHistory(workspaceId, taskId, page),
      queryFn: ({ signal }) => getTaskChangeHistory(workspaceId, taskId, page, signal),
    },
    queryClient,
  );
  if (query.isPending) return <Spin size="small" />;
  if (query.isError) {
    return (
      <Alert
        type="error"
        title={t("studioHistory.loadFailed")}
        action={
          <Button size="small" onClick={() => void query.refetch()}>
            {t("common.retry")}
          </Button>
        }
      />
    );
  }
  return (
    <Flex vertical gap={8}>
      {query.data.data.length > 0 ? (
        <Collapse
          ghost
          size="small"
          items={query.data.data.map((row) => ({
            key: row.id,
            label: <HistoryRowLabel row={row} />,
            children: <pre className="task-editor-run-log">{row.detail}</pre>,
          }))}
        />
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("studioHistory.empty")} />
      )}
      {query.data.total > query.data.pageSize && (
        <Pagination
          size="small"
          current={page}
          total={query.data.total}
          pageSize={query.data.pageSize}
          onChange={setPage}
        />
      )}
    </Flex>
  );
}

export default function TaskChangeHistory({ taskId }: { taskId?: number | undefined }) {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const permissions = useAuthPermissions();
  if (
    workspaceId == null ||
    !hasPermission(permissions, "WORKSPACE_VIEW") ||
    !hasPermission(permissions, "TASK_VIEW")
  ) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("studioHistory.noPermission")} />;
  }
  if (taskId == null) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("studioHistory.unsaved")} />;
  return <TaskHistoryPage key={`${String(workspaceId)}:${String(taskId)}`} workspaceId={workspaceId} taskId={taskId} />;
}
