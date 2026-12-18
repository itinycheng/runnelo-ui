import "./Dashboard.css";

import { CalendarOutlined, CaretRightOutlined, CheckOutlined, SyncOutlined, WarningFilled } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Card, Col, Empty, Flex, Row, Segmented, Statistic, Typography } from "antd";
import { type CSSProperties, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { type DashboardStats, getStats, getTrend, type TrendDataPoint } from "@/api/dashboard";
import { queryKeys } from "@/api/queryKeys";
import type { ExecutionStatus } from "@/constants/enums";
import { SECTION_GAP } from "@/constants/layout";
import { RUNS_PATH, workspacePath } from "@/router/paths";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { STATUS_TOKEN_COLOR } from "@/utils/statusColor";

import { chartTooltip } from "./chartTooltip";
import { RunListCard, StatusDonut } from "./panels";

const TREND_SERIES = [
  { key: "success", status: "SUCCESS", color: STATUS_TOKEN_COLOR.success },
  { key: "failed", status: "FAILURE", color: STATUS_TOKEN_COLOR.error },
  { key: "running", status: "RUNNING", color: STATUS_TOKEN_COLOR.info },
] as const;

type TimeRange = "7d" | "14d" | "30d";
type MetricTrend = TrendDataPoint & { total: number };

interface StatCardProps {
  title: string;
  scope: string;
  value: number | string;
  icon: ReactNode;
  color: string;
  to: string;
  trend: MetricTrend[];
  trendKey: keyof Omit<MetricTrend, "date">;
}

function StatCard({ title, scope, value, icon, color, to, trend, trendKey }: StatCardProps) {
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
            {trend.length > 1 && (
              <div className="dashboard-metric-trend" aria-hidden title={t("dashboard.last7Days")}>
                <ResponsiveContainer width="100%" height={40}>
                  <LineChart data={trend} margin={{ top: 2, right: 2, bottom: 2, left: 2 }} accessibilityLayer={false}>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Line
                      type="monotone"
                      dataKey={trendKey}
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
  const openRuns = (status: ExecutionStatus) =>
    void navigate(workspacePath(workspaceId, `${RUNS_PATH}?status=${status}`));
  return trend.length === 0 ? (
    <Flex align="center" justify="center" className="dashboard-chart">
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("dashboard.trendUnavailable")} />
    </Flex>
  ) : (
    <div className="dashboard-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          aria-label={t("dashboard.taskTrend")}
          data={trend}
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
              const series = TREND_SERIES.find((item) => item.key === e.dataKey);
              if (series) openRuns(series.status);
            }}
            wrapperStyle={{ cursor: "pointer" }}
          />
          {TREND_SERIES.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={t(`dashboard.${s.key}`)}
              stroke={s.color}
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--ant-color-bg-container)", cursor: "pointer" }}
              activeDot={{
                r: 5,
                stroke: "var(--ant-color-bg-container)",
                cursor: "pointer",
                onClick: () => {
                  openRuns(s.status);
                },
              }}
              onClick={() => {
                openRuns(s.status);
              }}
              style={{ cursor: "pointer" }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <AccessibleTrendTable trend={trend} />
    </div>
  );
}

interface TaskTrendCardProps {
  trend: TrendDataPoint[];
  timeRange: TimeRange;
  onTimeRangeChange: (next: TimeRange) => void;
}

function TaskTrendCard({ trend, timeRange, onTimeRangeChange }: TaskTrendCardProps) {
  const { t } = useTranslation();
  const timeRanges = [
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
          <Segmented
            aria-label={t("dashboard.taskTrend")}
            options={timeRanges}
            value={timeRange}
            onChange={(v) => {
              onTimeRangeChange(v as TimeRange);
            }}
            size="small"
          />
        </Flex>
        <TrendChart trend={trend} />
      </Card>
    </Col>
  );
}

function useDashboardTrend(workspaceId: number | null, timeRange: TimeRange) {
  return useQuery({
    queryKey: [...queryKeys.dashboard(workspaceId), "trend", timeRange],
    queryFn: () => getTrend(timeRange),
    enabled: workspaceId != null,
  });
}

function DashboardSummary({ stats, history }: { stats: DashboardStats | null; history: TrendDataPoint[] }) {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const username = useAuthStore((state) => state.user?.username);
  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 12 ? "dashboard.goodMorning" : "dashboard.hello";
  const trend = history.map((point) => ({ ...point, total: point.success + point.failed + point.running }));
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
          trend={trend}
          trendKey="total"
        />
        <StatCard
          title={t("dashboard.successTasks")}
          scope={last24h}
          value={stats?.successTasks ?? "-"}
          icon={<CheckOutlined />}
          color={STATUS_TOKEN_COLOR.success}
          to={workspacePath(workspaceId, `${RUNS_PATH}?status=SUCCESS`)}
          trend={trend}
          trendKey="success"
        />
        <StatCard
          title={t("dashboard.failedTasks")}
          scope={last24h}
          value={stats?.failedTasks ?? "-"}
          icon={<WarningFilled />}
          color={STATUS_TOKEN_COLOR.error}
          to={workspacePath(workspaceId, `${RUNS_PATH}?status=FAILURE`)}
          trend={trend}
          trendKey="failed"
        />
        <StatCard
          title={t("dashboard.runningTasks")}
          scope={t("dashboard.now")}
          value={stats?.runningTasks ?? "-"}
          icon={<SyncOutlined />}
          color={STATUS_TOKEN_COLOR.info}
          to={workspacePath(workspaceId, `${RUNS_PATH}?status=RUNNING`)}
          trend={trend}
          trendKey="running"
        />
      </Row>
    </header>
  );
}

export default function Dashboard() {
  const { t } = useTranslation();
  const [timeRange, setTimeRange] = useState<TimeRange>("7d");
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const { data: stats = null } = useQuery<DashboardStats>({
    queryKey: queryKeys.dashboard(workspaceId),
    queryFn: getStats,
    enabled: workspaceId != null,
    refetchInterval: 30_000,
  });
  const { data: metricHistory = [] } = useDashboardTrend(workspaceId, "7d");
  const { data: trend = [] } = useDashboardTrend(workspaceId, timeRange);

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

function AccessibleTrendTable({ trend }: { trend: TrendDataPoint[] }) {
  const { t } = useTranslation();
  return (
    <div className="app-sr-only">
      <table>
        <caption>{t("dashboard.taskTrend")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("dashboard.date")}</th>
            <th scope="col">{t("dashboard.success")}</th>
            <th scope="col">{t("dashboard.failed")}</th>
            <th scope="col">{t("dashboard.running")}</th>
          </tr>
        </thead>
        <tbody>
          {trend.map((point) => (
            <tr key={point.date}>
              <th scope="row">{point.date}</th>
              <td>{point.success}</td>
              <td>{point.failed}</td>
              <td>{point.running}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
