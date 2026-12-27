import "./Overview.css";

import { RightOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Col,
  ConfigProvider,
  Flex,
  Row,
  Skeleton,
  Statistic,
  Table,
  Tag,
  theme,
  Typography,
} from "antd";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { getCatalogs, getDataSources, getResources, getSysConfigs, getUsers, getWorkers } from "@/api/admin";
import { getAlertRules } from "@/api/alert";
import { queryKeys } from "@/api/queryKeys";
import { getWorkspaces } from "@/api/workspace";
import { queryClient } from "@/app/queryClient";
import { SECTION_GAP } from "@/constants/layout";
import { workspacePath } from "@/router/paths";
import { adminPath, adminRoutes } from "@/router/routes";
import { useAuthPermissions } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Worker } from "@/types/admin";
import type { PaginatedResponse, PaginationParams } from "@/types/common";
import { hasPermission } from "@/utils/permission";
import { statusColor } from "@/utils/statusColor";

const countPage = { page: 1, pageSize: 1 };
const workerPage = { page: 1, pageSize: 5 };

const metrics = ["workspaces", "users", "resources", "datasources"] as const;
const configurationPages = ["catalogs", "alert-rules", "sys-configs"] as const;
type MetricSegment = (typeof metrics)[number];
type ConfigurationSegment = (typeof configurationPages)[number];
type CountSegment = MetricSegment | ConfigurationSegment;
const countLoaders: Record<CountSegment, (params: PaginationParams) => Promise<PaginatedResponse<unknown>>> = {
  workspaces: getWorkspaces,
  users: getUsers,
  resources: getResources,
  datasources: getDataSources,
  catalogs: getCatalogs,
  "alert-rules": getAlertRules,
  "sys-configs": getSysConfigs,
};

function useAdminCount(segment: CountSegment) {
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  return useQuery(
    {
      queryKey: queryKeys.adminList(workspaceId, segment, countPage),
      queryFn: () => countLoaders[segment](countPage),
      select: (page) => page.total,
      enabled: workspaceId != null,
    },
    queryClient,
  );
}

function CountCard({ segment, title, icon }: { segment: MetricSegment; title: string; icon: ReactNode }) {
  const { t } = useTranslation();
  const query = useAdminCount(segment);
  const workspaceId = useWorkspaceStore((state) => state.currentId);

  return (
    <Link className="admin-overview-count" to={workspacePath(workspaceId, adminPath(segment))}>
      <Card size="small">
        <Flex vertical gap="small">
          <Flex justify="space-between" align="center" gap="small">
            <Statistic
              title={
                <Flex align="center" gap="small">
                  <span className="admin-overview-metric-icon">{icon}</span>
                  {title}
                </Flex>
              }
              value={query.data ?? "-"}
              loading={query.isPending}
            />
            <RightOutlined className="admin-overview-arrow" aria-hidden />
          </Flex>
          {query.isError && (
            <Typography.Text type="secondary" className="app-meta-text">
              {t("adminOverview.countUnavailable")}
            </Typography.Text>
          )}
        </Flex>
      </Card>
    </Link>
  );
}

function WorkerPanel() {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const workers = useQuery(
    {
      queryKey: queryKeys.adminList(workspaceId, "workers", workerPage),
      queryFn: () => getWorkers(workerPage),
      enabled: workspaceId != null,
    },
    queryClient,
  );

  return (
    <Card
      size="small"
      title={<h2 className="app-section-title">{t("menu.workers")}</h2>}
      extra={<Link to={workspacePath(workspaceId, adminPath("workers"))}>{t("dashboard.viewAll")}</Link>}
    >
      {workers.isError && (
        <Alert
          showIcon
          title={t("adminOverview.workersLoadFailed")}
          type={workers.data ? "warning" : "error"}
          action={
            <Button size="small" onClick={() => void workers.refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      )}
      <Table<Worker>
        rowKey="id"
        size="small"
        dataSource={workers.data?.data ?? []}
        loading={workers.isFetching}
        pagination={false}
        columns={[
          { title: t("common.name"), dataIndex: "name", ellipsis: true },
          {
            title: t("worker.ip"),
            dataIndex: "ip",
            ellipsis: true,
            render: (ip: string) => <code title={ip}>{ip}</code>,
          },
          {
            title: t("common.status"),
            dataIndex: "role",
            render: (_, worker) => <Tag color={statusColor(worker.role)}>{t(`enums.WorkerStatus.${worker.role}`)}</Tag>,
          },
        ]}
      />
      {workers.data && workers.data.total > workers.data.data.length && (
        <Typography.Text type="secondary" className="app-meta-text">
          {t("adminOverview.workerPreview", { shown: workers.data.data.length, total: workers.data.total })}
        </Typography.Text>
      )}
    </Card>
  );
}

function ConfigurationLink({
  segment,
  title,
  icon,
}: {
  segment: ConfigurationSegment;
  title: string;
  icon: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const query = useAdminCount(segment);
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  return (
    <Link to={workspacePath(workspaceId, adminPath(segment))}>
      {icon}
      <span>{title}</span>
      {query.isPending ? (
        <Skeleton.Button active size="small" />
      ) : (
        <Typography.Text type="secondary" className="admin-overview-link-count">
          {query.data?.toLocaleString(i18n.language) ?? t("adminOverview.countUnavailable")}
        </Typography.Text>
      )}
      <RightOutlined className="admin-overview-arrow" aria-hidden />
    </Link>
  );
}

export default function Overview() {
  const { t } = useTranslation();
  const { token } = theme.useToken();
  const permissions = useAuthPermissions();
  const available = adminRoutes.filter((route) => hasPermission(permissions, route.permission));
  const availableMetrics = metrics.flatMap((segment) => {
    const route = available.find((item) => item.segment === segment);
    return route ? [{ ...route, segment }] : [];
  });
  const configuration = configurationPages.flatMap((segment) => {
    const route = available.find((item) => item.segment === segment);
    return route ? [{ ...route, segment }] : [];
  });

  const content = (
    <Flex vertical gap={SECTION_GAP} className="admin-overview">
      <Flex component="header" align="center" style={{ minBlockSize: "var(--ant-control-height)" }}>
        <h1 className="app-page-title" style={{ margin: 0 }}>
          {t("adminOverview.pageTitle")}
        </h1>
      </Flex>
      <div className="admin-overview-metrics">
        {availableMetrics.map(({ segment, labelKey, Icon }) => (
          <CountCard
            key={segment}
            segment={segment}
            title={t(segment === "resources" ? "adminOverview.rootResources" : labelKey)}
            icon={<Icon aria-hidden />}
          />
        ))}
      </div>
      <Row gutter={[SECTION_GAP, SECTION_GAP]}>
        {available.some(({ segment }) => segment === "workers") && (
          <Col xs={24} lg={15}>
            <WorkerPanel />
          </Col>
        )}
        {configuration.length > 0 && (
          <Col xs={24} lg={9}>
            <Card
              size="small"
              title={<h2 className="app-section-title">{t("adminOverview.configuration")}</h2>}
              styles={{ body: { padding: 0 } }}
            >
              <div className="admin-overview-links">
                {configuration.map(({ segment, labelKey, Icon }) => (
                  <ConfigurationLink key={segment} segment={segment} title={t(labelKey)} icon={<Icon aria-hidden />} />
                ))}
              </div>
            </Card>
          </Col>
        )}
      </Row>
    </Flex>
  );

  return (
    <ConfigProvider
      theme={{
        components: {
          Card: { colorBgContainer: token.colorBgLayout, headerBg: token.colorBgLayout },
          Table: { colorBgContainer: token.colorBgLayout },
        },
      }}
    >
      {content}
    </ConfigProvider>
  );
}
