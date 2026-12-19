import "./RunList.css";

import { SettingOutlined } from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Flex, Space, Tag } from "antd";
import type { TFunction } from "i18next";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { queryKeys } from "@/api/queryKeys";
import { getFlowRuns } from "@/api/run";
import PageLoadError from "@/components/PageLoadError";
import { EXECUTION_STATUSES, JOB_FLOW_TYPES, JOB_TYPES, type JobFlowType, type JobType } from "@/constants/enums";
import { RUNS_PATH, workspacePath } from "@/router/paths";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { FlowRun, FlowRunListParams } from "@/types/run";

import { formatRunTags } from "./runDetails";
import { RunKillButton } from "./RunKillButton";
import { execStatusSemantic, formatDuration, getRunStatusFilter, isFlowType, type RunSemantic } from "./runStatus";
import { RunStatusTag } from "./RunStatusTag";
import { useKillFlowRun } from "./useKillFlowRun";

type RunType = JobType | JobFlowType;

function toParams(p: Record<string, unknown>) {
  const range = p["startRange"] as [string, string] | undefined;
  const name = p["name"];
  const type = p["type"];
  return {
    name: typeof name === "string" && name.length > 0 ? name : undefined,
    type: JOB_FLOW_TYPES.find((value) => value === type) ?? JOB_TYPES.find((value) => value === type),
    startFrom: range?.[0],
    startTo: range?.[1],
  };
}

const typeLabel = (type: RunType, t: (key: string) => string) =>
  t(`enums.${isFlowType(type) ? "JobFlowType" : "JobType"}.${type}`);

const buildTypeEnum = (t: TFunction) =>
  Object.fromEntries(JOB_FLOW_TYPES.map((v) => [v, { text: t(`enums.JobFlowType.${v}`) }] as const));

function useRunsPage(active: boolean, initialStatus?: string, initialType?: string) {
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const [params, setParams] = useState<FlowRunListParams>(() => {
    const status = EXECUTION_STATUSES.find((value) => value === initialStatus);
    return { page: 1, pageSize: 10, type: initialType, ...getRunStatusFilter(status && execStatusSemantic(status)) };
  });
  const query = useQuery({
    queryKey: queryKeys.runs.list(workspaceId, params),
    // This page owns its initial-load failure state, so suppress the global
    // notification and keep the error next to the table it affects.
    queryFn: () => getFlowRuns(params, { suppressErrorToast: true }),
    enabled: workspaceId != null && active,
  });
  const status = params.status ?? params.statuses?.[0];
  return { params, setParams, query, statusGroup: status ? execStatusSemantic(status) : ("all" as const) };
}

type RunsQuery = ReturnType<typeof useRunsPage>["query"];

type RunStatusChoice = RunSemantic | "all";
const runStatusOptions = [
  ["all", "common.all"],
  ["success", "enums.ExecutionStatus.SUCCESS"],
  ["failed", "dashboard.failed"],
  ["running", "enums.ExecutionStatus.RUNNING"],
  ["waiting", "enums.ExecutionStatus.WAITING"],
  ["killed", "enums.ExecutionStatus.KILLED"],
] as const;

function RunStatusFilter({
  selected,
  onChange,
}: {
  selected: RunStatusChoice;
  onChange: (choice: RunStatusChoice) => void;
}) {
  const { t } = useTranslation();
  return (
    <Flex wrap gap="var(--ant-padding-xxs)" role="group" aria-label={t("common.status")}>
      {runStatusOptions.map(([value, label]) => (
        <Button
          key={value}
          size="small"
          color={selected === value ? "primary" : "default"}
          variant={selected === value ? "filled" : "text"}
          aria-pressed={selected === value}
          onClick={() => {
            onChange(value);
          }}
        >
          {t(label)}
        </Button>
      ))}
    </Flex>
  );
}

function isInitialLoadFailed(query: RunsQuery): boolean {
  return query.isError && query.data == null;
}

function RunsRefreshError({ query }: { query: RunsQuery }) {
  const { t } = useTranslation();
  if (!query.isRefetchError) return null;
  return (
    <Alert
      type="error"
      showIcon
      title={t("runs.refreshError")}
      description={t("runs.refreshErrorDescription")}
      action={
        <Button size="small" onClick={() => void query.refetch()}>
          {t("common.retry")}
        </Button>
      }
      className="runs-refresh-error"
      data-testid="runs-refresh-error"
    />
  );
}

function runsTableLocale(query: RunsQuery, t: TFunction) {
  if (!isInitialLoadFailed(query)) return undefined;
  return {
    locale: {
      emptyText: (
        <PageLoadError
          title={t("runs.listLoadError")}
          description={t("runs.listLoadErrorDescription")}
          retryLabel={t("common.retry")}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ),
    },
  };
}

function RunActions({
  record,
  onOpenDetail,
  onKill,
}: {
  record: FlowRun;
  onOpenDetail: (id: string) => void;
  onKill: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Space size={8} style={{ whiteSpace: "nowrap" }}>
      <Button
        type="link"
        size="small"
        style={{ paddingInline: 4 }}
        onClick={() => {
          onOpenDetail(record.id);
        }}
      >
        {t("runs.detailAction")}
      </Button>
      <RunKillButton run={record} onKill={onKill} compact />
    </Space>
  );
}

const startRangeColumn = {
  dataIndex: "startRange",
  valueType: "dateTimeRange",
  hideInTable: true,
  formItemProps: { lightProps: { placement: "bottomRight", className: "runs-start-range" } },
  fieldProps: {
    placement: "bottomRight",
    popupAlign: { overflow: { adjustX: 1, adjustY: 1, shiftX: true, shiftY: true } },
    classNames: { popup: { root: "runs-start-range-picker" } },
  },
} satisfies ProColumns<FlowRun>;

function useRunColumns(openDetail: (id: string) => void, onKill: (id: string) => void) {
  const { t } = useTranslation();
  return useMemo<ProColumns<FlowRun>[]>(
    () => [
      { ...startRangeColumn, title: t("runs.startTime") },
      {
        title: t("common.name"),
        dataIndex: "name",
        width: 260,
        ellipsis: true,
        fixed: "left",
      },
      {
        title: t("runs.type"),
        dataIndex: "type",
        width: 120,
        valueType: "select",
        valueEnum: buildTypeEnum(t),
        render: (_, row) => <Tag>{typeLabel(row.type, t)}</Tag>,
      },
      {
        title: t("common.status"),
        dataIndex: "status",
        width: 110,
        search: false,
        render: (_, row) => <RunStatusTag status={row.status} />,
      },
      {
        title: t("runs.startTime"),
        dataIndex: "startTime",
        valueType: "dateTime",
        search: false,
        width: 180,
      },
      {
        title: t("runs.duration"),
        dataIndex: "duration",
        search: false,
        width: 105,
        render: (_, row) => formatDuration(row.duration),
      },
      { title: t("runs.owner"), dataIndex: "submitter", search: false, width: 120, ellipsis: true },
      {
        title: t("runs.endTime"),
        dataIndex: "endTime",
        valueType: "dateTime",
        search: false,
        width: 180,
      },
      {
        title: t("runs.tags"),
        dataIndex: "tags",
        search: false,
        width: 180,
        ellipsis: true,
        render: (_, row) => formatRunTags(row.tags),
      },
      {
        title: t("runs.flowId"),
        dataIndex: "flowId",
        search: false,
        width: 180,
        ellipsis: true,
      },
      {
        title: t("common.operation"),
        key: "actions",
        valueType: "option",
        width: 140,
        fixed: "right",
        render: (_, record) => <RunActions record={record} onOpenDetail={openDetail} onKill={onKill} />,
      },
    ],
    [t, openDetail, onKill],
  );
}

function runTableOptions(t: TFunction) {
  return {
    reload: false,
    density: false,
    setting: {
      draggable: false,
      children: <Button type="text" aria-label={t("common.columnSettings")} icon={<SettingOutlined aria-hidden />} />,
    },
  };
}

function useOpenRunDetail() {
  const { search } = useLocation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const navigate = useNavigate();
  return useCallback(
    (id: string) =>
      void navigate(
        { pathname: workspacePath(workspaceId, `${RUNS_PATH}/${encodeURIComponent(id)}`), search },
        { state: { fromRunsList: true } },
      ),
    [navigate, search, workspaceId],
  );
}

export default function RunList({ active = true }: { active?: boolean }) {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const runs = useRunsPage(active, searchParams.get("status") ?? undefined, searchParams.get("type") ?? undefined);

  const openDetail = useOpenRunDetail();
  const { mutate: onKill } = useKillFlowRun();

  const columns = useRunColumns(openDetail, onKill);

  return (
    <div className="runs-list" data-testid="run-list">
      <h1 className="app-sr-only">{t("runs.title")}</h1>
      <RunsRefreshError query={runs.query} />
      <ProTable<FlowRun>
        rowKey="id"
        cardProps={false}
        columns={columns}
        dataSource={runs.query.data?.data ?? []}
        loading={runs.query.isFetching && !isInitialLoadFailed(runs.query)}
        {...runsTableLocale(runs.query, t)}
        search={{ filterType: "light" }}
        toolbar={{
          className: "runs-list-toolbar",
          search: (
            <RunStatusFilter
              selected={runs.statusGroup}
              onChange={(choice) => {
                runs.setParams((current) => ({
                  ...current,
                  page: 1,
                  ...getRunStatusFilter(choice === "all" ? undefined : choice),
                }));
              }}
            />
          ),
        }}
        options={runTableOptions(t)}
        columnsState={{
          persistenceKey: "runnelo-runs-columns-v1",
          persistenceType: "localStorage",
          defaultValue: {
            endTime: { show: false },
            tags: { show: false },
            flowId: { show: false },
            actions: { fixed: "right", disable: true },
          },
        }}
        scroll={{ x: "max-content" }}
        form={{
          initialValues: {
            type: searchParams.get("type") ?? undefined,
          },
        }}
        toolBarRender={() => [
          <Button key="refresh" onClick={() => void runs.query.refetch()}>
            {t("common.refresh")}
          </Button>,
        ]}
        onSubmit={(values) => {
          runs.setParams((current) => ({ ...current, page: 1, ...toParams(values) }));
        }}
        onReset={() => {
          runs.setParams((current) => ({ ...current, page: 1, ...toParams({}) }));
        }}
        pagination={{
          current: runs.params.page,
          pageSize: runs.params.pageSize,
          total: runs.query.data?.total ?? 0,
          showSizeChanger: true,
          onChange: (page, pageSize) => {
            runs.setParams((current) => ({ ...current, page, pageSize }));
          },
        }}
      />
    </div>
  );
}
