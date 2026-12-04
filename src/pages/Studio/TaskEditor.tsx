import { useEffect, useId, useRef, useState } from "react";
import { Button, Empty, Flex, Form, Input, Typography, message } from "antd";
import type { FormInstance } from "antd";
import { CloseOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { format, type SqlLanguage } from "sql-formatter";
import CodeEditor from "@/components/CodeEditor";
import { KeyValueEditor } from "@/components/form";
import { JOB_TYPE_DBTYPE, type JobType } from "@/constants/enums";
import type { JobInfo } from "@/types/entities";
import { TASK_RETRY_DEFAULTS } from "./JobForm.typeChange";
import { TaskProperties } from "./TaskEditorFields";
import TaskEditorOutput from "./TaskEditorOutput";
import { TaskEditorToolbar, type TaskEditorPanel } from "./TaskEditorToolbar";
import { taskPayload, taskFingerprint } from "./taskPayload";
import { useSharedTaskDraft } from "./useSharedTaskDraft";
import "./TaskEditor.css";

const sqlDialects: Partial<Record<JobType, SqlLanguage>> = {
  MYSQL_SQL: "mysql",
  HIVE_SQL: "hive",
  CLICKHOUSE_SQL: "clickhouse",
  FLINK_SQL: "sql",
};
const jarTypes: JobType[] = ["FLINK_JAR", "COMMON_JAR"];

function draftFingerprint(values: JobInfo) {
  return taskFingerprint(taskPayload(values));
}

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
  hasCode,
  panel,
  id,
  onClose,
  fixedWorkflow,
  onTypeChange,
}: {
  form: FormInstance<JobInfo>;
  taskType?: JobType;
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
        {(panel === "review" || panel === "history") && (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t(panel === "review" ? "taskEditor.reviewUnavailable" : "taskEditor.historyUnavailable")}
          />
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
  parametersOpen?: boolean;
  onCloseParameters?: () => void;
}

function useTaskEditor({ initialTask, saveTask, draftId, onCloseParameters }: TaskEditorProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<JobInfo>();
  const shared = useSharedTaskDraft(form, initialTask, draftId);
  const [saving, setSaving] = useState(false);
  const [panel, setPanel] = useState<TaskEditorPanel | null>(null);
  const [invalidField, setInvalidField] = useState<(string | number)[]>();
  const inFlight = useRef(false);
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

  const save = async () => {
    if (inFlight.current) return;
    if (shared.baseline === draftFingerprint(form.getFieldsValue(true))) {
      void messageApi.info(t("taskForm.noChanges"));
      return;
    }
    if (!shared.beginSave()) return;
    inFlight.current = true;
    setSaving(true);
    try {
      await form.validateFields();
      const submitted = taskPayload(form.getFieldsValue(true));
      const saved = await saveTask(submitted);
      shared.finishSave(saved, submitted);
      void messageApi.success(t("common.saveSuccess"));
    } catch (error) {
      shared.finishSave();
      if (error && typeof error === "object" && "errorFields" in error) showValidationError();
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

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
    saving: saving || shared.savingElsewhere,
    panel,
    setPanel,
    taskType,
    sqlDialect,
    contextHolder,
    save,
    formatSql,
  };
}

export default function TaskEditor(props: TaskEditorProps) {
  const id = useId();
  const state = useTaskEditor(props);
  const {
    form,
    initialValues,
    saving,
    dirty,
    panel,
    setPanel,
    taskType,
    sqlDialect,
    contextHolder,
    save,
    formatSql,
    publish,
  } = state;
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
        saving={saving}
        panel={visiblePanel}
        panelId={`${id}-side`}
        onSave={() => void save()}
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
          hasCode={hasCode}
          fixedWorkflow={props.fixedWorkflow}
          onTypeChange={publish}
          onClose={() => togglePanel(null)}
        />
      </div>
      <TaskEditorOutput showResults={Boolean(taskType && JOB_TYPE_DBTYPE[taskType])} />
    </Form>
  );
}
