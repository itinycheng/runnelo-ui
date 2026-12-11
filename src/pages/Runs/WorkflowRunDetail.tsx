import { Empty, Select, Tabs } from "antd";
import { type ComponentRef, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { FlowRunDetail } from "@/types/run";

import { getRunTasks } from "./runDetails";
import { RunTimeline } from "./RunExecutionTimeline";
import { RunFlowGraph } from "./RunFlowGraph";
import { RunTaskDetail } from "./RunTaskDetail";

export default function WorkflowRunDetail({ run }: { run: FlowRunDetail }) {
  const { t } = useTranslation();
  const [view, setView] = useState("graph");
  const [taskId, setTaskId] = useState<string>();
  const pickerRef = useRef<ComponentRef<typeof Select>>(null);
  const tasks = getRunTasks(run);
  const selected = tasks.find((task) => task.id === taskId);
  const task = run.nodes.find((node) => node.id === selected?.id);

  function back() {
    setTaskId(undefined);
    requestAnimationFrame(() => pickerRef.current?.focus());
  }

  return (
    <div className="run-detail-stage">
      <section className="run-detail-panel" data-covered={!!selected} inert={!!selected} aria-label={t("runs.detail")}>
        <Tabs
          activeKey={view}
          onChange={setView}
          tabBarExtraContent={{
            right: (
              <Select
                ref={pickerRef}
                aria-label={t("runs.findTask")}
                placeholder={t("runs.findTask")}
                value={null}
                showSearch={{ optionFilterProp: "label" }}
                disabled={tasks.length === 0}
                className="run-detail-picker"
                options={tasks.map((item) => ({
                  value: item.id,
                  label: `${item.name} · ${t(`enums.ExecutionStatus.${item.status}`)}`,
                }))}
                onChange={(id: string) => {
                  setTaskId(id);
                }}
              />
            ),
          }}
          items={[
            {
              key: "graph",
              label: t("runs.graph"),
              children: run.graph.nodes.length ? (
                <RunFlowGraph graph={run.graph} onNodeClick={setTaskId} />
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("runs.noNodeData")} />
              ),
            },
            { key: "timeline", label: t("runs.timeline"), children: <RunTimeline run={run} onOpenTask={setTaskId} /> },
          ]}
        />
      </section>
      {selected && (
        <RunTaskDetail
          key={selected.id}
          task={task}
          summary={selected}
          onBack={back}
          backLabel={view === "timeline" ? t("runs.backToTimeline") : t("dag.backToCanvas")}
        />
      )}
    </div>
  );
}
