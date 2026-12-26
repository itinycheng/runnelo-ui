import "@/components/PanelResizeHandle/PanelResizeHandle.css";

import { DownOutlined, ReloadOutlined, UpOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Button, Empty, Flex, Pagination, Spin, Tabs, Tooltip, Typography } from "antd";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  useRef,
  useState,
} from "react";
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

export const MIN_OUTPUT_HEIGHT = 120;
export const MAX_OUTPUT_HEIGHT = 640;
/** Space kept above the output panel for the editor toolbar and content. */
const RESERVED_EDITOR_HEIGHT = 200;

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

function OutputToggle({ open, label, onToggle }: { open: boolean; label: string; onToggle: () => void }) {
  return (
    <Tooltip trigger={["hover", "focus"]} title={label}>
      <Button
        type="text"
        aria-label={label}
        aria-expanded={open}
        icon={open ? <DownOutlined aria-hidden /> : <UpOutlined aria-hidden />}
        onClick={onToggle}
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

/** Output panel height with a drag-to-resize handler (resets on refresh). */
function useOutputHeight(panelRef: RefObject<HTMLDivElement | null>) {
  const [height, setHeight] = useState<number>();

  const limit = (next: number) => {
    const available = panelRef.current?.parentElement?.clientHeight ?? 0;
    const max = available > 0 ? Math.max(MIN_OUTPUT_HEIGHT, available - RESERVED_EDITOR_HEIGHT) : MAX_OUTPUT_HEIGHT;
    return Math.min(max, Math.max(MIN_OUTPUT_HEIGHT, next));
  };
  const measured = () => Math.round(panelRef.current?.getBoundingClientRect().height ?? 0) || MIN_OUTPUT_HEIGHT;

  const resizeWithKey = (event: ReactKeyboardEvent) => {
    const step = event.shiftKey ? 20 : 10;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      setHeight(limit(measured() + (event.key === "ArrowUp" ? step : -step)));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setHeight(event.key === "Home" ? MIN_OUTPUT_HEIGHT : limit(MAX_OUTPUT_HEIGHT));
    }
  };

  const startResize = (event: ReactMouseEvent) => {
    event.preventDefault();
    const startY = event.clientY;
    const startHeight = measured();
    const onMove = (move: MouseEvent) => {
      setHeight(limit(startHeight + startY - move.clientY));
    };
    const onUp = () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
  };

  return { height, startResize, resizeWithKey };
}

export default function TaskEditorOutput({ workspaceId, taskId, submission, showResults }: OutputProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(Boolean(submission));
  const [view, setView] = useState(submission ? "runs" : "logs");
  const [selectedRun, setSelectedRun] = useState<JobRun>();
  const panelRef = useRef<HTMLDivElement>(null);
  const { height, startResize, resizeWithKey } = useOutputHeight(panelRef);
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

  const style = open && height !== undefined ? { height, maxHeight: "none" } : undefined;

  return (
    <div
      ref={panelRef}
      className={`task-editor-output panel-resize-boundary${open ? "" : " task-editor-output-collapsed"}`}
      style={style}
    >
      {open && (
        <div
          className="panel-resize-handle"
          data-edge="top"
          role="separator"
          tabIndex={0}
          aria-label={t("taskEditor.resizeOutput")}
          aria-orientation="horizontal"
          aria-valuemin={MIN_OUTPUT_HEIGHT}
          aria-valuemax={MAX_OUTPUT_HEIGHT}
          aria-valuenow={height}
          onMouseDown={startResize}
          onKeyDown={resizeWithKey}
        />
      )}
      <Tabs
        size="small"
        activeKey={activeKey}
        className="task-editor-output-tabs"
        items={items}
        onChange={setView}
        onTabClick={() => {
          setOpen(true);
        }}
        tabBarExtraContent={
          <OutputToggle
            open={open}
            label={label}
            onToggle={() => {
              setOpen((wasOpen) => !wasOpen);
            }}
          />
        }
      />
    </div>
  );
}
