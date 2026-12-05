import { useEffect, useId, useState } from "react";
import { Button, Empty, Flex, Form, Input, Typography, message } from "antd";
import type { FormInstance } from "antd";
import { CloseOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { format, type SqlLanguage } from "sql-formatter";
import CodeEditor from "@/components/CodeEditor";
import { KeyValueEditor } from "@/components/form";
import { JOB_TYPE_DBTYPE, type JobType } from "@/constants/enums";
import type { JobInfo } from "@/types/entities";
import type { CanvasTaskRunContext } from "@/api/taskRun";
import { useThemeStore } from "@/stores/themeStore";
import { TASK_RETRY_DEFAULTS } from "./JobForm.typeChange";
import { TaskProperties } from "./TaskEditorFields";
import TaskEditorOutput from "./TaskEditorOutput";
import TaskChangeHistory from "./TaskChangeHistory";
import { TaskEditorToolbar, type TaskEditorPanel } from "./TaskEditorToolbar";
import { useSharedTaskDraft } from "./useSharedTaskDraft";
import { useTaskEditorActions } from "./useTaskEditorActions";
import { nodeChangeId, useTrackTabChange } from "./studioTabChanges";
import "./TaskEditor.css";

const sqlDialects: Partial<Record<JobType, SqlLanguage>> = {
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
  const appearance = useThemeStore((state) => state.studioAppearance);
  return (
    <CodeEditor
      value={value ?? ""}
      onChange={onChange ?? (() => {})}
      taskType={taskType}
      theme={appearance === "light" ? "vs" : appearance}
      ariaLabel={ariaLabel}
      showStatusBar={false}
      fill
    />
  );
}

function TaskContent({ taskType, hasCode }: { taskType?: JobType; hasCode: boolean }) {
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

function TaskSidePanel({
  form,
  taskType,
  taskId,
  hasCode,
  panel,
  id,
  onClose,
  fixedWorkflow,
  onTypeChange,
}: {
  form: FormInstance<JobInfo>;
  taskType?: JobType;
  taskId?: number;
  hasCode: boolean;
  panel: TaskEditorPanel | null;
  id: string;
  onClose: () => void;
  fixedWorkflow?: boolean;
  onTypeChange: () => void;
}) {
  const { t } = useTranslation();
  return (
    <aside id={id} aria-labelledby={`${id}-title`} className="task-editor-side" hidden={!panel}>
      <Flex justify="space-between" align="center" className="task-editor-side-header">
        <Typography.Text id={`${id}-title`}>{panel && t(panelTitles[panel])}</Typography.Text>
        <Button type="text" icon={<CloseOutlined aria-hidden />} aria-label={t("common.close")} onClick={onClose} />
      </Flex>
      <div className="task-editor-side-body">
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
      </div>
    </aside>
  );
}

interface TaskEditorProps {
  initialTask: JobInfo | null;
  saveTask: (task: JobInfo) => Promise<JobInfo>;
  draftId?: string;
  fixedWorkflow?: boolean;
  canvasRunContext?: CanvasTaskRunContext;
  parametersOpen?: boolean;
  onCloseParameters?: () => void;
  onCloseSaveFailed?: () => void;
}

function useTaskEditor(props: TaskEditorProps) {
  const { initialTask, saveTask, draftId, canvasRunContext, onCloseParameters, onCloseSaveFailed } = props;
  const { t } = useTranslation();
  const [form] = Form.useForm<JobInfo>();
  const shared = useSharedTaskDraft(form, initialTask, draftId);
  const [panel, setPanel] = useState<TaskEditorPanel | null>(() =>
    draftId && !canvasRunContext ? "properties" : null,
  );
  const [invalidField, setInvalidField] = useState<(string | number)[]>();
  const [messageApi, contextHolder] = message.useMessage();
  const taskType = Form.useWatch("type", form) ?? shared.initialValues?.type;
  const sqlDialect = taskType && sqlDialects[taskType];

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

  const formatSql = () => {
    const code = form.getFieldValue("subject");
    if (!sqlDialect || typeof code !== "string" || !code.trim()) return;
    try {
      form.setFields([
        {
          name: "subject",
          value: format(code, {
            language: sqlDialect,
            keywordCase: "upper",
            paramTypes: { named: [":"], custom: [{ regex: String.raw`\$\{[^}]+\}` }] },
          }),
        },
      ]);
      shared.publish();
    } catch {
      void messageApi.warning(t("query.formatFailed"));
    }
  };

  return {
    form,
    ...shared,
    ...actions,
    panel,
    setPanel,
    taskType,
    sqlDialect,
    contextHolder,
    formatSql,
  };
}

export default function TaskEditor(props: TaskEditorProps) {
  const id = useId();
  const state = useTaskEditor(props);
  const { form, initialValues, dirty, panel, setPanel, taskType, sqlDialect, contextHolder, formatSql, publish } =
    state;
  const hasCode = Boolean(sqlDialect || taskType === "SHELL");
  const visiblePanel = props.parametersOpen ? "parameters" : hasCode || panel !== "properties" ? panel : null;
  const togglePanel = (next: TaskEditorPanel | null) => {
    if (props.parametersOpen) props.onCloseParameters?.();
    setPanel(next === visiblePanel ? null : next);
  };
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
        onFormat={sqlDialect ? formatSql : undefined}
        onPanel={togglePanel}
      />
      <div className="task-editor-stage">
        <div className="task-editor-main">
          <TaskContent taskType={taskType} hasCode={hasCode} />
          {!hasCode && (
            <TaskProperties
              form={form}
              taskType={taskType}
              fixedWorkflow={props.fixedWorkflow}
              onTypeChange={publish}
            />
          )}
        </div>
        <TaskSidePanel
          id={`${id}-side`}
          panel={visiblePanel}
          form={form}
          taskType={taskType}
          taskId={state.taskId}
          hasCode={hasCode}
          fixedWorkflow={props.fixedWorkflow}
          onTypeChange={publish}
          onClose={() => togglePanel(null)}
        />
      </div>
      <TaskEditorOutput
        key={JSON.stringify([state.workspaceId, state.taskId, state.submission?.sequence])}
        workspaceId={state.workspaceId}
        taskId={state.taskId}
        submission={state.submission?.snapshot}
        showResults={Boolean(taskType && JOB_TYPE_DBTYPE[taskType])}
      />
    </Form>
  );
}
