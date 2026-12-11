import { Button, Table, type TableColumnsType, Typography } from "antd";
import { useTranslation } from "react-i18next";

import type { FlowRunDetail } from "@/types/run";
import { executionStatusVisualColor } from "@/utils/statusColor";

import { buildRunTimeline, type RunTimelineRow } from "./buildRunTimeline";
import { formatDuration } from "./runStatus";
import { RunStatusTag } from "./RunStatusTag";

function timeLabel(time?: number) {
  return time == null ? "-" : new Date(time).toLocaleString();
}

function TimelineMarker({ row }: { row: RunTimelineRow }) {
  if (row.position == null) return "-";
  return (
    <div className="run-timeline-track" aria-hidden>
      <span
        style={{
          insetInlineStart: `${String(row.position)}%`,
          width: `${String(row.width)}%`,
          backgroundColor: executionStatusVisualColor(row.task.status),
        }}
      />
    </div>
  );
}

export function RunTimeline({ run, onOpenTask }: { run: FlowRunDetail; onOpenTask: (id: string) => void }) {
  const { t } = useTranslation();
  const timeline = buildRunTimeline(run);
  const columns: TableColumnsType<RunTimelineRow> = [
    {
      title: t("common.name"),
      key: "task",
      width: 250,
      ellipsis: true,
      render: (_, { task }) => (
        <Button
          className="run-timeline-task"
          type="link"
          onClick={(event) => {
            event.stopPropagation();
            onOpenTask(task.id);
          }}
        >
          {task.name}
        </Button>
      ),
    },
    {
      title: t("common.status"),
      key: "status",
      width: 120,
      render: (_, { task }) => <RunStatusTag status={task.status} />,
    },
    { title: t("runs.submittedAt"), dataIndex: "submitted", width: 178, render: timeLabel },
    { title: t("runs.endTime"), dataIndex: "ended", width: 178, render: timeLabel },
    {
      title: t("runs.timeline"),
      key: "interval",
      width: 205,
      render: (_, row) => <TimelineMarker row={row} />,
    },
  ];

  return (
    <section className="run-timeline" aria-label={t("runs.timeline")}>
      <Typography.Text type="secondary">
        {t("runs.timelineDescription")}
        {timeline.origin != null &&
          ` · ${timeLabel(timeline.origin)} · ${formatDuration(Math.round(timeline.span / 1000))}`}
      </Typography.Text>
      <Table<RunTimelineRow>
        size="small"
        rowKey={(row) => row.task.id}
        columns={columns}
        dataSource={timeline.rows}
        onRow={({ task }) => ({
          onClick: () => {
            onOpenTask(task.id);
          },
        })}
        pagination={false}
        scroll={{ x: 940 }}
      />
    </section>
  );
}
