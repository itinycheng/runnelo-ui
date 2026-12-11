import { ArrowLeftOutlined } from "@ant-design/icons";
import type { Node } from "@xyflow/react";
import { Button, Flex, Typography } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { JobType } from "@/constants/enums";
import type { JobInfo } from "@/types/entities";

import JobForm from "./JobForm";
import { newTaskDraft } from "./newTaskDraft";

interface WorkflowTaskEditorProps {
  node: Node;
  workflowId: number;
  workflowPath: string;
  dirty: boolean;
  canvasId: string;
  onBack: () => void;
  onSaved: (task: JobInfo) => void;
  active: boolean;
  onCloseSaveFailed: () => void;
}

export default function WorkflowTaskEditor({
  node,
  workflowId,
  workflowPath,
  dirty,
  canvasId,
  onBack,
  onSaved,
  active,
  onCloseSaveFailed,
}: WorkflowTaskEditorProps) {
  const { t } = useTranslation();
  const [opening] = useState(() =>
    typeof node.data["jobId"] === "number"
      ? { id: `job:${String(node.data["jobId"])}` }
      : {
          id: `${canvasId}:${node.id}`,
          draft: newTaskDraft(String(node.data["label"]), node.data["taskType"] as JobType, workflowId),
        },
  );
  const taskName = String(node.data["label"]);
  const path = [workflowPath, taskName].filter(Boolean).join(" / ");
  const pendingPlacement = Boolean(node.data["pendingPlacement"]);
  return (
    <Flex vertical className="workflow-task-editor" hidden={!active}>
      <Flex wrap align="center" gap={8} className="workflow-editor-header">
        <Button type="text" size="small" icon={<ArrowLeftOutlined aria-hidden />} onClick={onBack}>
          {t("dag.backToCanvas")}
        </Button>
        <Flex align="center" gap={8} className="workflow-editor-context">
          <Typography.Text className="workflow-editor-name" title={path}>
            {path}
          </Typography.Text>
          <Typography.Text type="secondary" role="status">
            {(dirty || node.data["jobId"] == null) && t("taskEditor.unsaved")}
          </Typography.Text>
          {node.data["jobId"] != null && pendingPlacement && (
            <Typography.Text type="secondary" role="status" className="workflow-placement-note">
              {t("dag.unsavedPlacement")}
            </Typography.Text>
          )}
        </Flex>
      </Flex>
      <div className="workflow-task-editor-body">
        <JobForm
          nodeId={opening.id}
          initialDraft={opening.draft}
          fixedWorkflow
          canvasRunContext={{ workflowId, vertexId: node.id, pendingPlacement }}
          onSaved={onSaved}
          onCloseSaveFailed={onCloseSaveFailed}
        />
      </div>
    </Flex>
  );
}
