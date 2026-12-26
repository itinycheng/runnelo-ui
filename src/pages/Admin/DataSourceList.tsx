import "./DataSourceList.css";

import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Badge, Button, Flex, message, Typography } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  createDataSource,
  type DataSourcePageParams,
  deleteDataSource,
  getDataSources,
  testDataSourceConnection,
  updateDataSource,
} from "@/api/admin";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import RowActions from "@/components/RowActions";
import { DB_TYPES, enumOptions } from "@/constants/enums";
import { SECTION_GAP } from "@/constants/layout";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { DataSource, DataSourceType } from "@/types/admin";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import DataSourceFormDrawer from "./DataSourceFormDrawer";
import { useAdminCrud } from "./useAdminCrud";

const connectionOutcomes = {
  passed: { status: "success", label: "datasource.testPassed" },
  rejected: { status: "error", label: "datasource.testRejected" },
  unavailable: { status: "warning", label: "datasource.testUnavailable" },
} as const;
type ConnectionOutcome = keyof typeof connectionOutcomes;
type ConnectionResult = { updateTime: string; check?: { outcome: ConnectionOutcome; time: number } };

function connectionAddress(url?: string) {
  if (!isNonEmptyString(url)) return "-";
  try {
    // Show only the host and port. JDBC URLs may contain credentials or options.
    return new URL(url.replace(/^jdbc:/i, "")).host || "-";
  } catch {
    return "-";
  }
}

function useConnectionTests() {
  const { t } = useTranslation();
  const [results, setResults] = useState<Partial<Record<string, ConnectionResult>>>({});
  const clear = (id: string) => {
    setResults((previous) => ({ ...previous, [id]: undefined }));
  };
  const complete = (record: DataSource, outcome: ConnectionOutcome) => {
    const time = Date.now();
    setResults((previous) => {
      if (!previous[record.id]) return previous;
      return { ...previous, [record.id]: { updateTime: record.updateTime, check: { outcome, time } } };
    });
  };
  const mutation = useMutation(
    {
      mutationFn: (record: DataSource) => testDataSourceConnection(record.id),
      onMutate: (record) => {
        setResults((previous) => ({ ...previous, [record.id]: { updateTime: record.updateTime } }));
      },
      onSuccess: (passed, record) => {
        complete(record, passed ? "passed" : "rejected");
        if (passed) void message.success(t("datasource.testOk"));
        else void message.error(t("datasource.testFailed"));
      },
      onError: (_, record) => {
        complete(record, "unavailable");
      },
    },
    queryClient,
  );
  return { ...mutation, results, clear };
}

function ConnectionResultBadge({ check, testing }: { check?: ConnectionResult["check"]; testing: boolean }) {
  const { t, i18n } = useTranslation();
  if (testing) return <Badge status="processing" text={t("datasource.testing")} />;
  if (!check) return <Badge status="default" text={t("datasource.notTested")} />;
  const outcome = connectionOutcomes[check.outcome];
  return (
    <div className="datasource-cell">
      <Badge status={outcome.status} text={t(outcome.label)} />
      <time dateTime={new Date(check.time).toISOString()} className="datasource-cell-meta">
        {new Intl.DateTimeFormat(i18n.language, { dateStyle: "short", timeStyle: "short" }).format(check.time)}
      </time>
    </div>
  );
}

type ConnectionTests = ReturnType<typeof useConnectionTests>;
type DataSourceCrud = ReturnType<typeof useDataSourceCrud>;

function useDataSourceCrud(clearTest: (id: string) => void) {
  return useAdminCrud("datasources", {
    create: createDataSource,
    update: async (id, values) => {
      const saved = await updateDataSource(id, values);
      clearTest(id);
      return saved;
    },
    remove: async (id) => {
      const removed = await deleteDataSource(id);
      clearTest(id);
      return removed;
    },
    editValues: ({ name, type, params, description }: DataSource) => ({
      name,
      type,
      params: params ?? { url: "" },
      description: description ?? "",
    }),
  });
}

function DataSourceIdentity({ name, description }: Pick<DataSource, "name" | "description">) {
  return (
    <div className="datasource-cell">
      <Typography.Text strong ellipsis={{ tooltip: name }}>
        {name}
      </Typography.Text>
      {isNonEmptyString(description) && (
        <Typography.Text type="secondary" className="app-meta-text" ellipsis={{ tooltip: description }}>
          {description}
        </Typography.Text>
      )}
    </div>
  );
}

function useDataSourceColumns(crud: DataSourceCrud, tests: ConnectionTests): ProColumns<DataSource>[] {
  const { t } = useTranslation();
  const pendingId = tests.isPending ? tests.variables.id : undefined;

  return [
    {
      title: t("common.name"),
      dataIndex: "name",
      render: (_, { name, description }) => <DataSourceIdentity name={name} description={description} />,
    },
    {
      title: t("datasource.endpoint"),
      key: "endpoint",
      width: 210,
      render: (_, record) => {
        const address = connectionAddress(record.params?.url);
        return <DataSourceEndpoint record={record} address={address} />;
      },
    },
    {
      title: t("datasource.lastTest"),
      key: "connectionResult",
      width: 150,
      render: (_, record) => {
        const result = tests.results[record.id];
        return (
          <ConnectionResultBadge
            testing={pendingId === record.id}
            check={result && result.updateTime === record.updateTime ? result.check : undefined}
          />
        );
      },
    },
    { title: t("common.updateTime"), dataIndex: "updateTime", valueType: "dateTime", width: 158 },
    {
      title: t("common.operation"),
      key: "action",
      width: 176,
      render: (_, record) => (
        <Flex gap={4} align="center">
          <Button
            size="small"
            loading={pendingId === record.id}
            disabled={pendingId !== undefined && pendingId !== record.id}
            onClick={() => {
              tests.mutate(record);
            }}
          >
            {t("datasource.test")}
          </Button>
          <RowActions
            actions={[
              {
                key: "edit",
                tooltip: t("common.edit"),
                icon: <EditOutlined />,
                onClick: () => {
                  crud.handleEdit(record);
                },
              },
              {
                key: "delete",
                tooltip: t("common.delete"),
                icon: <DeleteOutlined />,
                danger: true,
                confirm: t("datasource.deleteConfirmDesc", { name: record.name }),
                onClick: () => void crud.handleDelete(record.id),
              },
            ]}
          />
        </Flex>
      ),
    },
  ];
}

function DataSourceTypeFilter({
  selected,
  onChange,
}: {
  selected?: DataSourceType | undefined;
  onChange: (type?: DataSourceType) => void;
}) {
  const { t } = useTranslation();
  const options = [{ value: undefined, label: t("datasource.allTypes") }, ...enumOptions(DB_TYPES, "DbType", t)];
  return (
    <div className="datasource-types" role="group" aria-labelledby="datasource-type-heading">
      <h2 id="datasource-type-heading" className="app-meta-text">
        {t("datasource.typeFilter")}
      </h2>
      {options.map(({ value, label }) => (
        <Button
          key={value ?? "all"}
          type="text"
          aria-pressed={selected === value}
          onClick={() => {
            onChange(value);
          }}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}

function DataSourcePageHeader({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();
  return (
    <Flex component="header" align="center" justify="space-between" wrap gap={8}>
      <h1 className="app-page-title">{t("datasource.title")}</h1>
      <Button type="primary" icon={<PlusOutlined />} onClick={onAdd} data-testid="add-datasource-button">
        {t("datasource.add")}
      </Button>
    </Flex>
  );
}

function DataSourceResultsHeading({ title, total }: { title: string; total?: number | undefined }) {
  const { t } = useTranslation();
  return (
    <Flex align="center" gap={8} wrap>
      <h2 id="datasource-results-heading" className="app-section-title">
        {title}
      </h2>
      <Typography.Text type="secondary" className="app-meta-text" role="status">
        {total !== undefined && t("datasource.connectionCount", { count: total })}
      </Typography.Text>
    </Flex>
  );
}

export default function DataSourceList() {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const [params, setParams] = useState<DataSourcePageParams>({ page: 1, pageSize: 10 });
  const sources = useQuery(
    {
      queryKey: queryKeys.adminList(workspaceId, "datasources", params),
      queryFn: () => getDataSources(params),
      enabled: workspaceId != null,
    },
    queryClient,
  );
  const tests = useConnectionTests();
  const crud = useDataSourceCrud(tests.clear);
  const columns = useDataSourceColumns(crud, tests);
  const filterTitle = params.type ? t(`enums.DbType.${params.type}`) : t("datasource.allConnections");

  return (
    <Flex vertical gap={SECTION_GAP} className="datasource-list" data-testid="datasource-list">
      <DataSourcePageHeader onAdd={crud.handleAdd} />
      <div className="datasource-browser">
        <DataSourceTypeFilter
          selected={params.type}
          onChange={(type) => {
            setParams((previous) => ({ ...previous, type, page: 1 }));
          }}
        />
        <Flex
          component="section"
          vertical
          gap={8}
          aria-labelledby="datasource-results-heading"
          className="datasource-results"
        >
          {sources.isError && (
            <Alert
              showIcon
              type={sources.data ? "warning" : "error"}
              title={t("datasource.loadFailed")}
              action={
                <Button size="small" onClick={() => void sources.refetch()}>
                  {t("common.retry")}
                </Button>
              }
            />
          )}
          <ProTable<DataSource>
            headerTitle={<DataSourceResultsHeading title={filterTitle} total={sources.data?.total} />}
            rowKey="id"
            columns={columns}
            dataSource={sources.data?.data ?? []}
            loading={sources.isFetching}
            search={false}
            scroll={{ x: 880 }}
            options={{ reload: false }}
            toolBarRender={() => [
              <Button
                key="refresh"
                icon={<ReloadOutlined />}
                onClick={() => void sources.refetch()}
                loading={sources.isFetching}
              >
                {t("common.refresh")}
              </Button>,
            ]}
            pagination={{
              current: params.page,
              pageSize: params.pageSize,
              total: sources.data?.total ?? 0,
              showSizeChanger: true,
              onChange: (page, pageSize) => {
                setParams((previous) => ({ ...previous, page, pageSize }));
              },
            }}
          />
        </Flex>
      </div>
      <DataSourceFormDrawer {...crud.modal} />
    </Flex>
  );
}

function DataSourceEndpoint({ record, address }: { record: DataSource; address: string }) {
  const { t } = useTranslation();
  return (
    <div className="datasource-cell">
      <Typography.Text className="datasource-address" ellipsis={{ tooltip: address }}>
        {address}
      </Typography.Text>
      <Typography.Text type="secondary" className="app-meta-text">
        {t(`enums.DbType.${record.type}`)}
      </Typography.Text>
    </div>
  );
}
