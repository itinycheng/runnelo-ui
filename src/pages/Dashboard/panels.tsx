import { useQuery } from "@tanstack/react-query";
import { Button, Card, Empty, Flex, Spin, Table, type TableColumnsType, Tag, Typography } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import type { DashboardStats } from "@/api/dashboard";
import { queryKeys } from "@/api/queryKeys";
import { getFlowRuns } from "@/api/run";
import type { ExecutionStatus } from "@/constants/enums";
import { isFlowType } from "@/pages/Runs/runStatus";
import { FAILED_EXEC_STATUSES, formatDuration, RUNNING_EXEC_STATUSES } from "@/pages/Runs/runStatus";
import { RunStatusTag } from "@/pages/Runs/RunStatusTag";
import { RUNS_PATH, workspacePath } from "@/router/paths";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { FlowRun } from "@/types/run";
import { STATUS_TOKEN_COLOR } from "@/utils/statusColor";

import { chartTooltip } from "./chartTooltip";

function CardHeader({
  title,
  onViewAll,
  marginBottom = "var(--dashboard-panel-heading-gap, var(--app-space-3))",
}: {
  title: string;
  onViewAll?: () => void;
  marginBottom?: string;
}) {
  const { t } = useTranslation();
  return (
    <Flex
      justify="space-between"
      align="center"
      gap={8}
      wrap
      style={{
        minHeight: "var(--ant-control-height-sm)",
        marginBottom,
      }}
    >
      <h2 className="app-section-title" style={{ margin: 0 }}>
        {title}
      </h2>
      {onViewAll && (
        <Button
          type="link"
          size="small"
          className="app-meta-text"
          style={{ paddingInline: 0 }}
          aria-label={`${t("dashboard.viewAll")} ${title}`}
          onClick={onViewAll}
        >
          {t("dashboard.viewAll")}
        </Button>
      )}
    </Flex>
  );
}

// ---- Status donut (aggregates all run statuses into 3 buckets + Other) ----

interface DonutSlice {
  status: ExecutionStatus | "";
  name: string;
  value: number;
  color: string;
}

export function StatusDonut({ stats }: { stats: DashboardStats | null }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const total = stats?.totalTasks ?? 0;
  const success = stats?.successTasks ?? 0;
  const failed = stats?.failedTasks ?? 0;
  const running = stats?.runningTasks ?? 0;
  const other = Math.max(0, total - success - failed - running);
  const rate = total ? Math.round((success / total) * 100) : 0;

  const data: DonutSlice[] = [
    { status: "SUCCESS", name: t("dashboard.success"), value: success, color: STATUS_TOKEN_COLOR.success },
    { status: "FAILURE", name: t("dashboard.failed"), value: failed, color: STATUS_TOKEN_COLOR.error },
    { status: "RUNNING", name: t("dashboard.running"), value: running, color: STATUS_TOKEN_COLOR.info },
    ...(other > 0
      ? [{ status: "" as const, name: t("dashboard.other"), value: other, color: STATUS_TOKEN_COLOR.neutral }]
      : []),
  ];

  return (
    <Card
      size="small"
      style={{ height: "100%" }}
      styles={{
        body: {
          height: "100%",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          paddingBlock: "var(--ant-padding-xs)",
        },
      }}
    >
      <CardHeader title={t("dashboard.statusBreakdown")} marginBottom="var(--ant-margin-xs)" />
      <div
        className="dashboard-chart"
        style={{ position: "relative" }}
        role="img"
        aria-label={`${t("dashboard.statusBreakdown")}: ${String(success)} ${t("dashboard.successTasks")}, ${String(failed)} ${t("dashboard.failedTasks")}, ${String(running)} ${t("dashboard.runningTasks")}. ${String(rate)}% ${t("dashboard.successRate")}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data.map((item) => ({ ...item, fill: item.color, cursor: item.status ? "pointer" : "default" }))}
              dataKey="value"
              nameKey="name"
              innerRadius="58%"
              outerRadius="80%"
              paddingAngle={2}
              stroke="var(--ant-color-bg-container)"
              onClick={(_, index) => {
                const status = data[index]?.status;
                if (status !== undefined && status !== "")
                  void navigate(workspacePath(workspaceId, `${RUNS_PATH}?status=${status}`));
              }}
            />
            <Tooltip {...chartTooltip} position={{ y: 0 }} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
        <Flex
          vertical
          align="center"
          style={{ position: "absolute", inset: 0, justifyContent: "center", pointerEvents: "none" }}
        >
          <Typography.Text style={{ fontSize: 30, fontWeight: "var(--ant-font-weight-strong, 600)", lineHeight: 1 }}>
            {rate}%
          </Typography.Text>
          <Typography.Text type="secondary" className="app-meta-text">
            {t("dashboard.successRate")}
          </Typography.Text>
        </Flex>
      </div>
    </Card>
  );
}

// ---- Run lists ----

type RunListCardStatus = Extract<ExecutionStatus, "FAILURE" | "RUNNING">;

/** The list-card query should cover the whole semantic bucket (all "failed"/"running" statuses),
 * consistent with the tag colors + Kill affordance — not just the single literal status. */
const STATUS_BUCKETS: Record<RunListCardStatus, ExecutionStatus[]> = {
  FAILURE: FAILED_EXEC_STATUSES,
  RUNNING: RUNNING_EXEC_STATUSES,
};

interface RunListCardProps {
  status?: RunListCardStatus;
  title: string;
  emptyText: string;
}

function DashboardRunTable({ items, status }: { items: FlowRun[]; status?: RunListCardStatus | undefined }) {
  const { t } = useTranslation();
  const columns: TableColumnsType<FlowRun> = [
    {
      title: t("common.name"),
      dataIndex: "name",
      ellipsis: true,
      render: (name: string, run) => (
        <Flex align="center" gap={8}>
          {status && (
            <Tag style={{ margin: 0 }}>
              {t(`enums.${isFlowType(run.type) ? "JobFlowType" : "JobType"}.${run.type}`)}
            </Tag>
          )}
          <Typography.Text ellipsis title={name}>
            {name}
          </Typography.Text>
        </Flex>
      ),
    },
    {
      title: t("common.status"),
      key: "status",
      width: 140,
      render: (_, run) => <RunStatusTag status={run.status} />,
    },
  ];
  if (status === "FAILURE") {
    columns.push({
      title: t("runs.duration"),
      key: "duration",
      width: 92,
      align: "right",
      render: (_, run) => formatDuration(run.duration),
    });
  }
  return (
    <Table
      size="small"
      tableLayout="fixed"
      pagination={false}
      rowKey="id"
      columns={columns}
      dataSource={items}
      {...(status ? { scroll: { x: status === "FAILURE" ? 415 : 325 } } : {})}
    />
  );
}

export function RunListCard({ status, title, emptyText }: RunListCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const params = { page: 1, pageSize: 5, statuses: status && STATUS_BUCKETS[status] };
  const {
    data,
    isError,
    isPending: loading,
  } = useQuery({
    queryKey: queryKeys.runs.list(workspaceId, params),
    queryFn: () => getFlowRuns(params),
    enabled: workspaceId != null,
    refetchInterval: status === "RUNNING" ? 5_000 : 30_000,
  });
  const items: FlowRun[] = data?.data ?? [];

  return (
    <Card
      size="small"
      className="dashboard-run-list"
      style={{ height: "100%" }}
      styles={{
        body: { height: "100%", display: "flex", flexDirection: "column", paddingBlock: "var(--ant-padding-xs)" },
      }}
    >
      <CardHeader
        title={title}
        onViewAll={() => navigate(workspacePath(workspaceId, status ? `${RUNS_PATH}?status=${status}` : RUNS_PATH))}
      />
      {loading ? (
        <Flex justify="center" style={{ padding: 40 }}>
          <Spin />
        </Flex>
      ) : items.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={isError ? t("dashboard.listLoadError") : emptyText}
          style={{ padding: "24px 0" }}
        />
      ) : (
        <DashboardRunTable items={items} status={status} />
      )}
    </Card>
  );
}
