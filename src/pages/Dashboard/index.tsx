import "./Dashboard.css";

import { CalendarOutlined, CaretRightOutlined, CheckOutlined, SyncOutlined, WarningFilled } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Card, Col, Empty, Flex, Row, Segmented, Statistic, Typography } from "antd";
import { type CSSProperties, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import {
  countFailedTasks,
  type DashboardStats,
  getStats,
  getTrend,
  type TrendDataPoint,
  type TrendRange,
} from "@/api/dashboard";
import { queryKeys } from "@/api/queryKeys";
import { EXECUTION_STATUSES } from "@/constants/enums";
import { SECTION_GAP } from "@/constants/layout";
import { RUNS_PATH, workspacePath } from "@/router/paths";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { executionStatusVisualColor, STATUS_TOKEN_COLOR } from "@/utils/statusColor";

import { chartTooltip } from "./chartTooltip";
import { RunListCard, StatusDonut } from "./panels";

interface StatCardProps {
  title: string;
  scope: string;
  value: number | string;
  icon: ReactNode;
  color: string;
  to: string;
  trend?: { value: number }[];
}

function StatCard({ title, scope, value, icon, color, to, trend }: StatCardProps) {
  const { t } = useTranslation();
  return (
    <Col xs={24} sm={12} lg={6}>
      <Link className="dashboard-metric-link" to={to} aria-label={`${title} ${scope}: ${String(value)}`}>
        <Card
          size="small"
          className="dashboard-metric"
          style={{ "--dashboard-metric-color": color } as CSSProperties}
          styles={{ body: { paddingBlock: "var(--ant-padding-xs)" } }}
        >
          <Flex align="center" gap={12}>
            <span className="dashboard-metric-icon" aria-hidden>
              {icon}
            </span>
            <div>
              <Statistic
                title={title}
                value={value}
                styles={{
                  content: {
                    fontSize: 26,
                    fontWeight: "var(--ant-font-weight-strong, 600)",
                    lineHeight: 1.1,
                    fontVariantNumeric: "tabular-nums",
                  },
                }}
              />
              <Typography.Text type="secondary">{scope}</Typography.Text>
            </div>
            {trend && trend.length > 1 && (
              <div className="dashboard-metric-trend" aria-hidden title={t("dashboard.last7Days")}>
                <ResponsiveContainer width="100%" height={40}>
                  <LineChart data={trend} margin={{ top: 2, right: 2, bottom: 2, left: 2 }} accessibilityLayer={false}>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="currentColor"
                      strokeWidth={1.5}
                      dot={false}
                      activeDot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Flex>
        </Card>
      </Link>
    </Col>
  );
}

function TrendChart({ trend }: { trend: TrendDataPoint[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const statuses = [...new Set(trend.flatMap(({ counts }) => Object.keys(counts)))].sort();
  if (statuses.length === 0) {
    return (
      <Flex align="center" justify="center" className="dashboard-chart">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("dashboard.trendUnavailable")} />
      </Flex>
    );
  }

  const series = statuses.map((status) => {
    const known = EXECUTION_STATUSES.find((value) => value === status);
    return {
      status,
      label: t(`enums.ExecutionStatus.${status}`, { defaultValue: status }),
      color: known ? executionStatusVisualColor(known) : STATUS_TOKEN_COLOR.info,
    };
  });
  const zeros = Object.fromEntries(statuses.map((status) => [status, 0]));
  const points = trend.map(({ date, counts }) => ({ date, ...zeros, ...counts }));
  const openRuns = (status: string) =>
    void navigate(workspacePath(workspaceId, `${RUNS_PATH}?status=${encodeURIComponent(status)}&exact=true`));
  return (
    <div className="dashboard-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          aria-label={t("dashboard.taskTrend")}
          data={points}
          margin={{ top: 8, right: 12, bottom: 0, left: -16 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--ant-color-border-secondary)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 12 }}
            tickFormatter={(date: string) => date.replace(/^\d{4}-/, "")}
            stroke="var(--ant-color-text-tertiary)"
          />
          <YAxis tick={{ fontSize: 12 }} stroke="var(--ant-color-text-tertiary)" allowDecimals={false} width={44} />
          <Tooltip {...chartTooltip} cursor={{ stroke: "var(--ant-color-border)" }} />
          <Legend
            onClick={(e) => {
              if (typeof e.dataKey === "string") openRuns(e.dataKey);
            }}
            wrapperStyle={{ cursor: "pointer" }}
          />
          {series.map(({ status, label, color }) => (
            <Line
              key={status}
              type="monotone"
              dataKey={status}
              name={label}
              stroke={color}
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--ant-color-bg-container)", cursor: "pointer" }}
              activeDot={{
                r: 5,
                stroke: "var(--ant-color-bg-container)",
                cursor: "pointer",
                onClick: () => {
                  openRuns(status);
                },
              }}
              onClick={() => {
                openRuns(status);
              }}
              style={{ cursor: "pointer" }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <AccessibleTrendTable series={series} trend={trend} />
    </div>
  );
}

interface TaskTrendCardProps {
  trend: ReturnType<typeof useDashboardTrend>;
  timeRange: TrendRange;
  onTimeRangeChange: (next: TrendRange) => void;
}

function TaskTrendCard({ trend, timeRange, onTimeRangeChange }: TaskTrendCardProps) {
  const { t } = useTranslation();
  const timeRanges: { label: string; value: TrendRange }[] = [
    { label: t("dashboard.last7Days"), value: "7d" },
    { label: t("dashboard.last14Days"), value: "14d" },
    { label: t("dashboard.last30Days"), value: "30d" },
  ];

  return (
    <Col xs={24} lg={12}>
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
        <Flex justify="space-between" align="center" wrap gap={8} style={{ marginBottom: "var(--ant-margin-xs)" }}>
          <h2 className="app-section-title" style={{ margin: 0 }}>
            {t("dashboard.taskTrend")}
          </h2>
          <Segmented<TrendRange>
            aria-label={t("dashboard.taskTrend")}
            options={timeRanges}
            value={timeRange}
            onChange={onTimeRangeChange}
            size="small"
          />
        </Flex>
        {trend.isPending ? (
          <div className="dashboard-chart" aria-busy />
        ) : trend.isLoadingError ? (
          <Flex align="center" justify="center" className="dashboard-chart" role="alert">
            {t("dashboard.trendLoadError")}
          </Flex>
        ) : (
          <TrendChart trend={trend.data} />
        )}
      </Card>
    </Col>
  );
}

function useDashboardTrend(workspaceId: number | null, timeRange: TrendRange) {
  return useQuery({
    queryKey: [...queryKeys.dashboard(workspaceId), "trend", timeRange],
    queryFn: () => getTrend(timeRange),
    refetchInterval: 30_000,
    enabled: workspaceId != null,
  });
}

function DashboardSummary({ stats, history }: { stats: DashboardStats | null; history: TrendDataPoint[] }) {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const username = useAuthStore((state) => state.user?.username);
  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 12 ? "dashboard.goodMorning" : "dashboard.hello";
  const last24h = t("dashboard.last24h");

  return (
    <header>
      <Flex align="center" justify="space-between" wrap gap={12} className="dashboard-summary-heading">
        <h1 className="app-page-title">
          {isNonEmptyString(username) ? t(greeting, { username }) : t("dashboard.title")}
        </h1>
        <Typography.Text type="secondary" className="dashboard-summary-period">
          <CalendarOutlined aria-hidden />
          {last24h}
        </Typography.Text>
      </Flex>
      <Row gutter={[SECTION_GAP, SECTION_GAP]}>
        <StatCard
          title={t("dashboard.totalRuns")}
          scope={last24h}
          value={stats?.totalTasks ?? "-"}
          icon={<CaretRightOutlined />}
          color="var(--ant-color-primary)"
          to={workspacePath(workspaceId, RUNS_PATH)}
        />
        <StatCard
          title={t("dashboard.successTasks")}
          scope={last24h}
          value={stats?.successTasks ?? "-"}
          icon={<CheckOutlined />}
          color={STATUS_TOKEN_COLOR.success}
          to={workspacePath(workspaceId, `${RUNS_PATH}?status=SUCCESS`)}
          trend={history.map(({ counts }) => ({ value: counts["SUCCESS"] ?? 0 }))}
        />
        <StatCard
          title={t("dashboard.failedTasks")}
          scope={last24h}
          value={stats?.failedTasks ?? "-"}
          icon={<WarningFilled />}
          color={STATUS_TOKEN_COLOR.error}
          to={workspacePath(workspaceId, `${RUNS_PATH}?status=FAILURE`)}
          trend={history.map((point) => ({ value: countFailedTasks(point.counts) }))}
        />
        <StatCard
          title={t("dashboard.runningTasks")}
          scope={t("dashboard.now")}
          value={stats?.runningTasks ?? "-"}
          icon={<SyncOutlined />}
          color={STATUS_TOKEN_COLOR.info}
          to={workspacePath(workspaceId, `${RUNS_PATH}?status=RUNNING`)}
        />
      </Row>
    </header>
  );
}

export default function Dashboard() {
  const { t } = useTranslation();
  const [timeRange, setTimeRange] = useState<TrendRange>("7d");
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const { data: stats = null } = useQuery<DashboardStats>({
    queryKey: queryKeys.dashboard(workspaceId),
    queryFn: getStats,
    enabled: workspaceId != null,
    refetchInterval: 30_000,
  });
  const trend = useDashboardTrend(workspaceId, timeRange);
  // The backend returns every calendar day in ascending order for all three ranges.
  const metricHistory = trend.data?.slice(-7) ?? [];

  return (
    <div className="dashboard-page">
      <DashboardSummary stats={stats} history={metricHistory} />
      <Row gutter={[SECTION_GAP, SECTION_GAP]}>
        <TaskTrendCard trend={trend} timeRange={timeRange} onTimeRangeChange={setTimeRange} />
        <Col xs={24} sm={12} lg={6}>
          <StatusDonut stats={stats} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <RunListCard title={t("dashboard.recentRuns")} emptyText={t("dashboard.noRecentRuns")} />
        </Col>
      </Row>
      <Row gutter={[SECTION_GAP, SECTION_GAP]}>
        <Col xs={24} lg={12}>
          <RunListCard status="FAILURE" title={t("dashboard.recentFailed")} emptyText={t("dashboard.noFailures")} />
        </Col>
        <Col xs={24} lg={12}>
          <RunListCard status="RUNNING" title={t("dashboard.runningNow")} emptyText={t("dashboard.nothingRunning")} />
        </Col>
      </Row>
    </div>
  );
}

function AccessibleTrendTable({
  trend,
  series,
}: {
  trend: TrendDataPoint[];
  series: { status: string; label: string }[];
}) {
  const { t } = useTranslation();
  return (
    <div className="app-sr-only">
      <table>
        <caption>{t("dashboard.taskTrend")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("dashboard.date")}</th>
            {series.map(({ status, label }) => (
              <th key={status} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {trend.map((point) => (
            <tr key={point.date}>
              <th scope="row">{point.date}</th>
              {series.map(({ status }) => (
                <td key={status}>{point.counts[status] ?? 0}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
