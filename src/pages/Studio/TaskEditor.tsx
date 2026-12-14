import "./TaskEditor.css";

import type { FormInstance } from "antd";
import { Empty, Form, Input, message } from "antd";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import type { CanvasTaskRunContext } from "@/api/taskRun";
import CodeEditor from "@/components/CodeEditor";
import { KeyValueEditor } from "@/components/form";
import { JOB_TYPE_DBTYPE, type JobType } from "@/constants/enums";
import type { SqlDialect } from "@/lib/sqlFormatter";
import type { JobInfo } from "@/types/entities";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { TASK_RETRY_DEFAULTS } from "./JobForm.typeChange";
import StudioSideDrawer from "./StudioSideDrawer";
import { nodeChangeId, useTrackTabChange } from "./studioTabChanges";
import TaskChangeHistory from "./TaskChangeHistory";
import { TaskProperties } from "./TaskEditorFields";
import TaskEditorOutput from "./TaskEditorOutput";
import { type TaskEditorPanel, TaskEditorToolbar } from "./TaskEditorToolbar";
import { useSharedTaskDraft } from "./useSharedTaskDraft";
import { useTaskCodeFormatter } from "./useTaskCodeFormatter";
import { useTaskEditorActions } from "./useTaskEditorActions";

const sqlDialects: Partial<Record<JobType, SqlDialect>> = {
  MYSQL_SQL: "mysql",
  HIVE_SQL: "hive",
  CLICKHOUSE_SQL: "clickhouse",
  FLINK_SQL: "sql",
};
const jarTypes: JobType[] = ["FLINK_JAR", "COMMON_JAR"];

function CodeField({
  value,
  onChange,
  taskType,
  ariaLabel,
}: {
  value?: string;
  onChange?: (content: string) => void;
  taskType: JobType;
  ariaLabel: string;
}) {
  return (
    <CodeEditor
      value={value ?? ""}
      onChange={onChange ?? (() => {})}
      taskType={taskType}
      options={{ fontSize: 14, lineHeight: 20 }}
      ariaLabel={ariaLabel}
      showStatusBar={false}
      fill
    />
  );
}

function TaskContent({ taskType, hasCode }: { taskType?: JobType | undefined; hasCode: boolean }) {
  const { t } = useTranslation();
  if (taskType && hasCode) {
    const label = t(taskType === "SHELL" ? "taskForm.scriptContent" : "taskForm.sql");
    return (
      <Form.Item
        name="subject"
        className="task-editor-code"
        rules={[{ required: true, message: t("taskEditor.codeRequired") }]}
      >
        <CodeField taskType={taskType} ariaLabel={label} />
      </Form.Item>
    );
  }
  if (taskType && jarTypes.includes(taskType)) {
    return (
      <div className="task-editor-artifact">
        <Form.Item
          name="subject"
          label={t("taskForm.jarPath")}
          rules={[{ required: true, message: t("taskForm.jarPathRequired") }]}
        >
          <Input />
        </Form.Item>
      </div>
    );
  }
  return null;
}

const panelTitles = {
  properties: "taskEditor.properties",
  history: "taskEditor.history",
  review: "taskEditor.review",
  parameters: "sidePanel.params",
} as const;

interface TaskEditorProps {
  initialTask: JobInfo | null;
  saveTask: (task: JobInfo) => Promise<JobInfo>;
  draftId?: string | undefined;
  fixedWorkflow?: boolean | undefined;
  canvasRunContext?: CanvasTaskRunContext | undefined;
  parametersOpen?: boolean | undefined;
  onCloseParameters?: (() => void) | undefined;
  settingsPanelOpen?: boolean | undefined;
  onTaskPanelOpen?: (() => void) | undefined;
  onCloseSaveFailed?: (() => void) | undefined;
}

function useTaskEditor(props: TaskEditorProps) {
  const { initialTask, saveTask, draftId, canvasRunContext, onCloseParameters, onCloseSaveFailed } = props;
  const { t } = useTranslation();
  const [form] = Form.useForm<JobInfo>();
  const shared = useSharedTaskDraft(form, initialTask, draftId);
  const [panel, setPanel] = useState<TaskEditorPanel | null>(() =>
    isNonEmptyString(draftId) && !canvasRunContext ? "properties" : null,
  );
  const [invalidField, setInvalidField] = useState<(string | number)[]>();
  const [messageApi, contextHolder] = message.useMessage();
  const taskType = Form.useWatch((values: Partial<JobInfo>) => values.type, form) ?? shared.initialValues?.type;
  const sqlDialect = taskType && sqlDialects[taskType];

  const formatDialect = sqlDialect ?? (taskType === "SHELL" ? "shell" : undefined);
  const formatter = useTaskCodeFormatter(form, formatDialect, shared.publish, () => {
    void messageApi.warning(t(sqlDialect ? "query.formatFailed" : "taskEditor.formatShellFailed"));
  });

  useEffect(() => {
    if (invalidField) form.scrollToField(invalidField, { block: "nearest", focus: true });
  }, [form, invalidField, panel]);

  const showValidationError = () => {
    const invalid = form.getFieldsError().find((field) => field.errors.length);
    if (!invalid) return;
    onCloseParameters?.();
    const [name, configField] = invalid.name;
    const inToolbar = name === "execMode" || name === "deployMode" || (name === "config" && configField === "dsId");
    if (!inToolbar && name !== "subject" && (sqlDialect || taskType === "SHELL")) setPanel("properties");
    setInvalidField([...invalid.name]);
  };

  const actions = useTaskEditorActions({
    form,
    shared,
    saveTask,
    canvas: canvasRunContext,
    messageApi,
    onInvalid: showValidationError,
  });
  useTrackTabChange(canvasRunContext ? nodeChangeId(canvasRunContext.vertexId) : "task", {
    kind: "task",
    label: initialTask?.name,
    dirty: shared.dirty,
    busy: actions.toolbarActions.busy,
    canSave: actions.toolbarActions.canSave,
    save: async () => {
      const saved = await actions.save();
      if (!saved) onCloseSaveFailed?.();
      return saved;
    },
    discard: shared.discard,
  });

  return {
    form,
    ...shared,
    ...actions,
    ...formatter,
    panel,
    setPanel,
    taskType,
    sqlDialect,
    contextHolder,
  };
}

function getVisiblePanel(parametersOpen: boolean | undefined, hasCode: boolean, panel: TaskEditorPanel | null) {
  if (parametersOpen === true) return "parameters";
  return hasCode || panel !== "properties" ? panel : null;
}

function TaskSideDrawer({
  contentId,
  form,
  taskType,
  taskId,
  hasCode,
  panel,
  fixedWorkflow,
  onTypeChange,
  onClose,
}: {
  contentId: string;
  form: FormInstance<JobInfo>;
  taskType?: JobType | undefined;
  taskId?: number | undefined;
  hasCode: boolean;
  panel: TaskEditorPanel | null;
  fixedWorkflow?: boolean | undefined;
  onTypeChange: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <StudioSideDrawer
      open={panel !== null}
      title={panel ? t(panelTitles[panel]) : ""}
      contentId={contentId}
      onClose={onClose}
    >
      {hasCode && (
        <div hidden={panel !== "properties"}>
          <TaskProperties form={form} taskType={taskType} fixedWorkflow={fixedWorkflow} onTypeChange={onTypeChange} />
        </div>
      )}
      <div hidden={panel !== "parameters"}>
        <Form.Item name="params">
          <KeyValueEditor />
        </Form.Item>
      </div>
      {panel === "history" && <TaskChangeHistory taskId={taskId} />}
      {panel === "review" && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("taskEditor.reviewUnavailable")} />
      )}
    </StudioSideDrawer>
  );
}

export default function TaskEditor(props: TaskEditorProps) {
  const id = useId();
  const state = useTaskEditor(props);
  const { form, initialValues, panel, setPanel, taskType, sqlDialect, contextHolder, publish } = state;
  const { dirty, canFormat, formatCode, formatting, taskId, workspaceId, submission } = state;
  const hasCode = Boolean(sqlDialect || taskType === "SHELL");
  const visiblePanel = getVisiblePanel(props.parametersOpen, hasCode, panel);
  const togglePanel = (next: TaskEditorPanel | null = null) => {
    if (props.parametersOpen === true) props.onCloseParameters?.();
    const resolved = next === visiblePanel ? null : next;
    if (resolved !== null) props.onTaskPanelOpen?.();
    setPanel(resolved);
  };

  // A settings drawer or the task parameters panel owns the pane while open, so drop the
  // local selection; otherwise it would reopen by itself once that panel closes.
  useEffect(() => {
    if (props.settingsPanelOpen === true || props.parametersOpen === true) setPanel(null);
  }, [props.settingsPanelOpen, props.parametersOpen, setPanel]);
  return (
    <Form
      name={id}
      form={form}
      initialValues={initialValues ?? { config: TASK_RETRY_DEFAULTS }}
      onValuesChange={publish}
      layout="vertical"
      size="small"
      className="task-editor"
    >
      {contextHolder}
      <TaskEditorToolbar
        taskType={taskType}
        hasCode={hasCode}
        dirty={dirty}
        action={state.toolbarActions}
        panel={visiblePanel}
        panelId={`${id}-side`}
        onFormat={canFormat ? () => void formatCode() : undefined}
        formatting={formatting}
        onPanel={togglePanel}
      />
      <div className="task-editor-main">
        <TaskContent taskType={taskType} hasCode={hasCode} />
        {!hasCode && (
          <TaskProperties form={form} taskType={taskType} fixedWorkflow={props.fixedWorkflow} onTypeChange={publish} />
        )}
      </div>
      <TaskEditorOutput
        key={JSON.stringify([workspaceId, taskId, submission?.sequence])}
        workspaceId={workspaceId}
        taskId={taskId}
        submission={submission?.snapshot}
        showResults={Boolean(taskType && JOB_TYPE_DBTYPE[taskType])}
      />
      <TaskSideDrawer
        contentId={`${id}-side`}
        form={form}
        taskType={taskType}
        taskId={taskId}
        hasCode={hasCode}
        panel={visiblePanel}
        fixedWorkflow={props.fixedWorkflow}
        onTypeChange={publish}
        onClose={() => {
          togglePanel(null);
        }}
      />
    </Form>
  );
}
