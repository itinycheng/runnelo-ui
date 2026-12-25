import { useMutation, useQuery } from "@tanstack/react-query";
import { message } from "antd";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { getDataSources } from "@/api/admin";
import { execQuery } from "@/api/query";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import type { CodeEditorHandle } from "@/components/CodeEditor";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { DataSource } from "@/types/admin";
import { downloadCsv } from "@/utils/file";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { type QueryHistoryEntry, useQueryHistory } from "./useQueryHistory";

export interface DsOption {
  label: string;
  value: string;
}

type QueryDatasource = Pick<DataSource, "name" | "type"> & { id: string | number };

function datasourceOption(datasource: QueryDatasource): DsOption {
  return { label: `${datasource.name} (${datasource.type})`, value: String(datasource.id) };
}

/** State + handlers backing the SQL query console page. */
export function useQueryConsole() {
  const { t } = useTranslation();
  const editorRef = useRef<CodeEditorHandle>(null);
  const [datasourceId, setDatasourceId] = useState<string>();
  const [sql, setSql] = useState("SELECT 1;");
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const history = useQueryHistory();
  const datasourceQuery = useQuery(
    {
      queryKey: queryKeys.adminList(workspaceId, "query-datasources", { page: 1, pageSize: 100 }),
      queryFn: () => getDataSources({ page: 1, pageSize: 100 }),
      enabled: workspaceId != null,
      staleTime: 60_000,
    },
    queryClient,
  );
  const options: DsOption[] = useMemo(
    () => (datasourceQuery.data?.data ?? []).map(datasourceOption),
    [datasourceQuery.data],
  );
  const selectedDatasourceId = datasourceId ?? options[0]?.value;
  const execution = useMutation({ mutationFn: execQuery }, queryClient);

  const run = async () => {
    if (!isNonEmptyString(selectedDatasourceId)) {
      message.warning(t("query.selectDatasourceFirst"));
      return;
    }
    // Run the highlighted statement when there's a selection, else the whole editor.
    const selection = editorRef.current?.getSelectedText().trim();
    const toRun = isNonEmptyString(selection) ? selection : sql.trim();
    if (!toRun) {
      message.warning(t("query.sqlRequired"));
      return;
    }
    try {
      await execution.mutateAsync({ datasourceId: selectedDatasourceId, sql: toRun });
      history.add(toRun, selectedDatasourceId, Date.now());
    } catch {
      // handled by the global interceptor toast
    }
  };

  const formatSql = async () => {
    if (!sql.trim()) return;
    try {
      const formatter = await import("@/lib/sqlFormatter");
      const formatted = formatter.formatSql(sql, "sql");
      setSql((current) => (current === sql ? formatted : current));
    } catch {
      message.warning(t("query.formatFailed"));
    }
  };

  const clear = () => {
    setSql("");
    execution.reset();
  };

  const pickHistory = (entry: QueryHistoryEntry) => {
    setSql(entry.sql);
    if (isNonEmptyString(entry.datasourceId)) setDatasourceId(entry.datasourceId);
  };

  const exportCsv = () => {
    if (execution.data?.success !== true || execution.data.rows.length === 0) return;
    downloadCsv(`query-${String(Date.now())}.csv`, execution.data.columns, execution.data.rows);
  };

  const insertToken = (text: string) => editorRef.current?.insertText(text);

  return {
    editorRef,
    options,
    datasourceId: selectedDatasourceId,
    setDatasourceId,
    sql,
    setSql,
    running: execution.isPending,
    result: execution.data ?? null,
    history,
    run: () => void run(),
    formatSql: () => void formatSql(),
    clear,
    pickHistory,
    exportCsv,
    insertToken,
  };
}
