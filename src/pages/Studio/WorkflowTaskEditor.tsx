import { useState } from "react";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { Button, Flex, Typography } from "antd";
import type { Node } from "@xyflow/react";
import { useTranslation } from "react-i18next";
import { JOB_TYPE_CLASSIFICATION, type JobType } from "@/constants/enums";
import type { JobInfo } from "@/types/entities";
import JobForm from "./JobForm";

interface WorkflowTaskEditorProps {
  node: Node;
  workflowId: number;
  workflowName?: string;
  canvasId: string;
  onBack: () => void;
  onSaved: (task: JobInfo) => void;
}

function newTask(node: Node, workflowId: number): JobInfo {
  const type = node.data.taskType as JobType;
  return {
    name: String(node.data.label),
    flowId: workflowId,
    type,
    execMode: "BATCH",
    deployMode: JOB_TYPE_CLASSIFICATION[type] === "FLINK" ? "FLINK_YARN_PER" : "RUN_LOCAL",
    routeUrl: [],
  };
}

export default function WorkflowTaskEditor({
  node,
  workflowId,
  workflowName,
  canvasId,
  onBack,
  onSaved,
}: WorkflowTaskEditorProps) {
  const { t } = useTranslation();
  const [opening] = useState(() =>
    typeof node.data.jobId === "number"
      ? { id: `job:${node.data.jobId}` }
      : { id: `${canvasId}:${node.id}`, draft: newTask(node, workflowId) },
  );
  return (
    <Flex vertical className="workflow-task-editor">
      <Flex align="center" gap={8} className="workflow-task-editor-context">
        <Button type="text" size="small" icon={<ArrowLeftOutlined aria-hidden />} onClick={onBack}>
          {t("dag.backToCanvas")}
        </Button>
        <Typography.Text type="secondary" ellipsis>
          {workflowName && <>{workflowName} / </>}
          {String(node.data.label)}
        </Typography.Text>
        {node.data.jobId == null && <Typography.Text type="secondary">{t("dag.unsavedTask")}</Typography.Text>}
        {node.data.jobId != null && Boolean(node.data.pendingPlacement) && (
          <Typography.Text type="secondary">{t("dag.unsavedPlacement")}</Typography.Text>
        )}
      </Flex>
      <div className="workflow-task-editor-body">
        <JobForm
          nodeId={opening.id}
          initialDraft={opening.draft}
          fixedWorkflow
          canvasRunContext={{ workflowId, vertexId: node.id, pendingPlacement: Boolean(node.data.pendingPlacement) }}
          onSaved={onSaved}
        />
      </div>
    </Flex>
  );
}
