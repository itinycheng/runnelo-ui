import "./RunList.css";

import { CloseCircleFilled, DownOutlined, SettingOutlined } from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, DatePicker, Flex, Popover, Space, Tag } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import type { TFunction } from "i18next";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { queryKeys } from "@/api/queryKeys";
import { getFlowRuns } from "@/api/run";
import PageLoadError from "@/components/PageLoadError";
import { EXECUTION_STATUSES, JOB_FLOW_TYPES, JOB_TYPES } from "@/constants/enums";
import { RUNS_PATH, workspacePath } from "@/router/paths";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { FlowRun, FlowRunListParams } from "@/types/run";

import { formatRunTags } from "./runDetails";
import { RunKillButton } from "./RunKillButton";
import { execStatusSemantic, formatDuration, getRunStatusFilter, isFlowType, type RunSemantic } from "./runStatus";
import { RunStatusTag } from "./RunStatusTag";
import { useKillFlowRun } from "./useKillFlowRun";

function toParams(p: Record<string, unknown>) {
  const name = p["name"];
  const type = p["type"];
  return {
    name: typeof name === "string" && name.length > 0 ? name : undefined,
    type: JOB_FLOW_TYPES.find((value) => value === type) ?? JOB_TYPES.find((value) => value === type),
  };
}

const typeLabel = (type: string, t: (key: string) => string) =>
  t(`enums.${isFlowType(type) ? "JobFlowType" : "JobType"}.${type}`);

const buildTypeEnum = (t: TFunction) =>
  Object.fromEntries(JOB_FLOW_TYPES.map((v) => [v, { text: t(`enums.JobFlowType.${v}`) }] as const));

function useRunsPage(active: boolean, search: URLSearchParams) {
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const [params, setParams] = useState<FlowRunListParams>(() => {
    const status = EXECUTION_STATUSES.find((value) => value === search.get("status"));
    const filter =
      search.get("exact") === "true" && status ? { status } : getRunStatusFilter(status && execStatusSemantic(status));
    return { page: 1, pageSize: 10, type: search.get("type") ?? undefined, ...filter };
  });
  const query = useQuery({
    queryKey: queryKeys.runs.list(workspaceId, params),
    // This page owns its initial-load failure state, so suppress the global
    // notification and keep the error next to the table it affects.
    queryFn: () => getFlowRuns(params, { suppressErrorToast: true }),
    enabled: workspaceId != null && active,
  });
  const status = params.status ?? params.statuses?.[0];
  const group = status && execStatusSemantic(status);
  const exactStatus = params.status && getRunStatusFilter(group).statuses ? params.status : undefined;
  const statusGroup: RunStatusChoice | undefined = exactStatus ? undefined : (group ?? "all");
  return { params, setParams, query, exactStatus, statusGroup };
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
  exactStatus,
  onChange,
}: {
  selected: RunStatusChoice | undefined;
  exactStatus: FlowRunListParams["status"];
  onChange: (choice: RunStatusChoice) => void;
}) {
  const { t } = useTranslation();
  return (
    <Flex className="runs-status-filter" wrap gap="var(--ant-padding-xxs)" role="group" aria-label={t("common.status")}>
      {exactStatus && (
        <Button
          size="small"
          color="primary"
          variant="filled"
          aria-pressed
          onClick={() => {
            onChange("all");
          }}
        >
          {t(`enums.ExecutionStatus.${exactStatus}`)} ×
        </Button>
      )}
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

type StartRange = Pick<FlowRunListParams, "startFrom" | "startTo">;

function RunStartRange({ range, onChange }: { range: StartRange; onChange: (range: StartRange) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { startFrom, startTo } = range;
  const dates: [Dayjs, Dayjs] | null =
    startFrom !== undefined && startTo !== undefined ? [dayjs(startFrom), dayjs(startTo)] : null;
  const label = t("runs.startTime");
  const summary = dates?.map((date) => date.format("YYYY-MM-DD HH:mm:ss")).join(" – ");
  const text = summary === undefined ? label : `${label}: ${summary}`;
  const commit = (next: StartRange) => {
    onChange(next);
    setOpen(false);
  };
  return (
    <div className="runs-start-time-filter" data-active={open || dates !== null}>
      <Popover
        trigger="click"
        placement="bottomRight"
        open={open}
        onOpenChange={setOpen}
        destroyOnHidden
        content={
          <div className="runs-start-range" role="group" aria-label={label}>
            <DatePicker.RangePicker
              showTime
              allowClear
              value={dates}
              placeholder={[t("runs.startRangeFrom"), t("runs.startRangeTo")]}
              placement="bottomRight"
              popupAlign={{ overflow: { adjustX: 1, adjustY: 1, shiftX: true, shiftY: true } }}
              classNames={{ popup: { root: "runs-start-range-picker" } }}
              onChange={(next) => {
                commit({ startFrom: next?.[0]?.toISOString(), startTo: next?.[1]?.toISOString() });
              }}
            />
          </div>
        }
      >
        <Button
          type="text"
          className="runs-start-time-label"
          styles={{ content: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" } }}
          icon={dates === null && <DownOutlined aria-hidden />}
          iconPlacement="end"
          title={text}
          aria-expanded={open}
        >
          {text}
        </Button>
      </Popover>
      {dates !== null && (
        <Button
          type="text"
          size="small"
          className="runs-start-time-clear"
          icon={<CloseCircleFilled aria-hidden />}
          aria-label={t("runs.clearStartRange")}
          onClick={() => {
            commit({ startFrom: undefined, startTo: undefined });
          }}
        />
      )}
    </div>
  );
}

function RunListFilters({ runs }: { runs: ReturnType<typeof useRunsPage> }) {
  return (
    <>
      <RunStatusFilter
        selected={runs.statusGroup}
        exactStatus={runs.exactStatus}
        onChange={(choice) => {
          runs.setParams((current) => ({
            ...current,
            page: 1,
            ...getRunStatusFilter(choice === "all" ? undefined : choice),
          }));
        }}
      />
      <RunStartRange
        range={runs.params}
        onChange={(range) => {
          runs.setParams((current) => ({ ...current, ...range, page: 1 }));
        }}
      />
    </>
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

function useRunColumns(openDetail: (id: string) => void, onKill: (id: string) => void) {
  const { t } = useTranslation();
  return useMemo<ProColumns<FlowRun>[]>(
    () => [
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
  const runs = useRunsPage(active, searchParams);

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
          search: <RunListFilters runs={runs} />,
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
