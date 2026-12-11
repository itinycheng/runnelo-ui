import { DownOutlined, ReloadOutlined, UpOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Button, Empty, Flex, Pagination, Spin, Tabs, Tooltip, Typography } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { queryKeys } from "@/api/queryKeys";
import { getJobRunLog, getTaskRuns } from "@/api/run";
import { execIsRunning } from "@/pages/Runs/runStatus";
import { RunStatusTag } from "@/pages/Runs/RunStatusTag";
import type { JobInfo } from "@/types/entities";
import type { JobRun } from "@/types/run";

interface OutputProps {
  workspaceId: number | null;
  taskId?: number | undefined;
  submission?: JobInfo | undefined;
  showResults: boolean;
}

function OutputEmpty({ label }: { label: string }) {
  return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={label} />;
}

function SubmissionSummary({ task }: { task: JobInfo }) {
  const { t } = useTranslation();
  const datasource = task.config && "dsId" in task.config ? task.config.dsId : undefined;
  const details = [
    datasource != null && `${t("taskForm.datasource")} #${String(datasource)}`,
    task.deployMode && t(`enums.DeployMode.${task.deployMode}`),
    t(`enums.ExecutionMode.${task.execMode}`),
    task.version == null || task.version === "" ? undefined : `${t("taskForm.version")} ${task.version}`,
  ].filter(Boolean);
  return (
    <Flex vertical className="task-editor-run-summary" role="status">
      <Typography.Text>{t("taskEditor.runSubmitted")}</Typography.Text>
      <Typography.Text type="secondary">{details.join(" · ")}</Typography.Text>
    </Flex>
  );
}

function OutputRefresh({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  const label = t("common.refresh");
  return (
    <Tooltip title={label} trigger={["hover", "focus"]}>
      <Button
        type="text"
        icon={<ReloadOutlined aria-hidden />}
        loading={loading}
        aria-label={label}
        onClick={onClick}
      />
    </Tooltip>
  );
}

interface TaskHistoryProps {
  taskId: number;
  workspaceId: number;
  submission?: JobInfo | undefined;
  onSelect: (run: JobRun) => void;
}

function TaskRunHistory({ workspaceId, taskId, submission, onSelect }: TaskHistoryProps) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [pollUntil] = useState(() => (submission ? Date.now() + 60_000 : 0));
  const query = useQuery({
    queryKey: queryKeys.runs.task(workspaceId, taskId, page),
    queryFn: ({ signal }) => getTaskRuns(taskId, page, signal),
    refetchInterval: ({ state }) =>
      Date.now() < pollUntil || state.data?.data.some((run) => execIsRunning(run.status)) === true ? 5_000 : false,
  });
  return (
    <>
      <Flex align="center" justify="space-between">
        {submission ? <SubmissionSummary task={submission} /> : <span />}
        <OutputRefresh loading={query.isFetching} onClick={() => void query.refetch()} />
      </Flex>
      {query.isError && <Typography.Text type="danger">{t("taskEditor.runHistoryFailed")}</Typography.Text>}
      {query.data?.data.map((run) => (
        <Flex key={run.id} className="task-editor-run-row" align="center" wrap gap={8}>
          <Button
            type="link"
            onClick={() => {
              onSelect(run);
            }}
          >
            {t("taskEditor.runLogFor", { id: run.id })}
          </Button>
          {run.startTime && (
            <Typography.Text type="secondary">{new Date(run.startTime).toLocaleString()}</Typography.Text>
          )}
          <RunStatusTag status={run.status} />
        </Flex>
      ))}
      {query.data?.total === 0 && <OutputEmpty label={t("runHistory.noRecords")} />}
      {query.data && query.data.total > query.data.pageSize && (
        <Pagination
          current={page}
          total={query.data.total}
          pageSize={query.data.pageSize}
          onChange={setPage}
          showSizeChanger={false}
        />
      )}
    </>
  );
}

function TaskRunLog({ workspaceId, run }: { workspaceId: number; run: JobRun }) {
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: queryKeys.runs.log(workspaceId, run.id),
    queryFn: ({ signal }) => getJobRunLog(run.id, signal),
    refetchInterval: execIsRunning(run.status) ? 5_000 : false,
  });
  return (
    <>
      <Flex align="center" justify="space-between">
        <Typography.Text>{t("taskEditor.runLogFor", { id: run.id })}</Typography.Text>
        <OutputRefresh loading={query.isFetching} onClick={() => void query.refetch()} />
      </Flex>
      {query.isPending && <Spin size="small" />}
      {query.isError && <Typography.Text type="danger">{t("runs.logLoadFailed")}</Typography.Text>}
      {query.data && <pre className="task-editor-run-log">{query.data.content || t("taskEditor.runLogEmpty")}</pre>}
    </>
  );
}

export default function TaskEditorOutput({ workspaceId, taskId, submission, showResults }: OutputProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(Boolean(submission));
  const [view, setView] = useState(submission ? "runs" : "logs");
  const [selectedRun, setSelectedRun] = useState<JobRun>();
  const label = t(open ? "taskEditor.collapseOutput" : "taskEditor.expandOutput");
  const activeKey = view === "results" && !showResults ? "logs" : view;
  const items = ["logs", ...(showResults ? ["results"] : []), "runs"].map((key) => ({
    key,
    label: t(`taskEditor.output.${key}`),
    children: open && activeKey === key ? output() : null,
  }));

  function output() {
    if (activeKey === "results") return <OutputEmpty label={t("taskEditor.resultsUnavailable")} />;
    if (workspaceId == null || taskId == null) return <OutputEmpty label={t("taskEditor.noSavedTask")} />;
    if (activeKey === "logs") {
      return selectedRun ? (
        <TaskRunLog workspaceId={workspaceId} run={selectedRun} />
      ) : (
        <OutputEmpty label={t("taskEditor.selectRunForLogs")} />
      );
    }
    return (
      <TaskRunHistory
        workspaceId={workspaceId}
        taskId={taskId}
        submission={submission}
        onSelect={(run) => {
          setSelectedRun(run);
          setView("logs");
        }}
      />
    );
  }

  return (
    <Tabs
      size="small"
      activeKey={activeKey}
      className={open ? "task-editor-output" : "task-editor-output task-editor-output-collapsed"}
      items={items}
      styles={{ indicator: { background: "var(--ant-color-border)" } }}
      onChange={setView}
      onTabClick={() => {
        setOpen(true);
      }}
      tabBarExtraContent={
        <Tooltip trigger={["hover", "focus"]} title={label}>
          <Button
            type="text"
            aria-label={label}
            aria-expanded={open}
            icon={open ? <DownOutlined aria-hidden /> : <UpOutlined aria-hidden />}
            onClick={() => {
              setOpen((wasOpen) => !wasOpen);
            }}
          />
        </Tooltip>
      }
    />
  );
}
