import { useState } from "react";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { Button, Flex, Typography } from "antd";
import type { Node } from "@xyflow/react";
import { useTranslation } from "react-i18next";
import type { JobType } from "@/constants/enums";
import type { JobInfo } from "@/types/entities";
import JobForm from "./JobForm";
import { newTaskDraft } from "./newTaskDraft";

interface WorkflowTaskEditorProps {
  node: Node;
  workflowId: number;
  workflowName?: string;
  canvasId: string;
  onBack: () => void;
  onSaved: (task: JobInfo) => void;
  active: boolean;
  onCloseSaveFailed: () => void;
}

export default function WorkflowTaskEditor({
  node,
  workflowId,
  workflowName,
  canvasId,
  onBack,
  onSaved,
  active,
  onCloseSaveFailed,
}: WorkflowTaskEditorProps) {
  const { t } = useTranslation();
  const [opening] = useState(() =>
    typeof node.data.jobId === "number"
      ? { id: `job:${node.data.jobId}` }
      : {
          id: `${canvasId}:${node.id}`,
          draft: newTaskDraft(String(node.data.label), node.data.taskType as JobType, workflowId),
        },
  );
  return (
    <Flex vertical className="workflow-task-editor" hidden={!active}>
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
          onCloseSaveFailed={onCloseSaveFailed}
        />
      </div>
    </Flex>
  );
}
