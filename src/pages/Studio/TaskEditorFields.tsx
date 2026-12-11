import type { FormInstance, SelectProps } from "antd";
import { Col, Flex, Form, Input, InputNumber, Row, Select } from "antd";
import { useTranslation } from "react-i18next";

import { FlowSelect, WorkerSelect } from "@/components/form";
import { CompactPicker } from "@/components/form/PickerLoadError";
import {
  DEPLOY_MODES,
  enumOptions,
  EXECUTION_MODES,
  JOB_TYPE_CLASSIFICATION,
  JOB_TYPE_DBTYPE,
  type JobType,
} from "@/constants/enums";
import { SqlDatasourceField } from "@/pages/Studio/tasks/configFields";
import { FIELD_COL, FULL_COL } from "@/pages/Studio/tasks/formLayout";
import { getTaskTypeDef, taskTypeOptions } from "@/pages/Studio/tasks/registry";
import type { JobInfo } from "@/types/entities";

import { typeChangeFields } from "./JobForm.typeChange";
import TaskVersionSelect from "./TaskVersionSelect";

function resetForType(form: FormInstance, nextType: JobType) {
  form.setFields(
    typeChangeFields(
      nextType,
      form.getFieldValue("execMode") as string | undefined,
      form.getFieldValue("deployMode") as string | undefined,
    ),
  );
}

interface TaskPropertyFields {
  form: FormInstance<JobInfo>;
  fixedWorkflow?: boolean | undefined;
  onTypeChange: () => void;
}

function CommonFields({ form, fixedWorkflow, onTypeChange }: TaskPropertyFields) {
  const { t } = useTranslation();
  return (
    <>
      <Col {...FIELD_COL}>
        <Form.Item name="name" label={t("common.name")} rules={[{ required: true }]}>
          <Input />
        </Form.Item>
      </Col>
      <Col {...FIELD_COL}>
        <Form.Item name="flowId" label={t("taskForm.flowId")} rules={[{ required: true }]}>
          <FlowSelect disabled={fixedWorkflow} />
        </Form.Item>
      </Col>
      <Col {...FIELD_COL}>
        <Form.Item name="type" label={t("common.type")} rules={[{ required: true }]}>
          <Select
            options={taskTypeOptions(t)}
            onChange={(v: JobType) => {
              resetForType(form, v);
              onTypeChange();
            }}
          />
        </Form.Item>
      </Col>
      <Col {...FULL_COL}>
        <Form.Item
          name="routeUrl"
          label={t("taskForm.worker")}
          rules={[{ required: true, message: t("taskForm.workerRequired") }]}
        >
          <WorkerSelect />
        </Form.Item>
      </Col>
      <Col {...FULL_COL}>
        <Form.Item name="description" label={t("common.description")}>
          <Input.TextArea rows={2} />
        </Form.Item>
      </Col>
    </>
  );
}

function RetryFields() {
  const { t } = useTranslation();
  return (
    <>
      <Col {...FIELD_COL}>
        <Form.Item name={["config", "retryTimes"]} label={t("taskForm.retryTimes")}>
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>
      </Col>
      <Col {...FIELD_COL}>
        <Form.Item name={["config", "retryInterval"]} label={t("taskForm.retryInterval")}>
          <Input />
        </Form.Item>
      </Col>
    </>
  );
}

export function TaskProperties({ taskType, ...props }: TaskPropertyFields & { taskType?: JobType | undefined }) {
  const def = taskType ? getTaskTypeDef(taskType) : undefined;
  const datasourceInToolbar = taskType && JOB_TYPE_DBTYPE[taskType];
  return (
    <Row gutter={16}>
      <CommonFields {...props} />
      {def && !datasourceInToolbar && <def.ConfigFields />}
      <RetryFields />
    </Row>
  );
}

function ExecutionSelect(props: SelectProps) {
  return (
    <CompactPicker>
      <Select {...props} popupMatchSelectWidth={false} />
    </CompactPicker>
  );
}

export function ExecutionFields({ taskType }: { taskType?: JobType | undefined }) {
  const { t } = useTranslation();
  const isFlink = taskType && JOB_TYPE_CLASSIFICATION[taskType] === "FLINK";
  const deployModes = isFlink === true ? DEPLOY_MODES.filter((mode) => mode !== "RUN_LOCAL") : (["RUN_LOCAL"] as const);
  return (
    <Flex wrap gap={6} align="start" className="task-editor-execution">
      <Form.Item name="version" className="task-editor-version" normalize={(value?: string) => value ?? ""}>
        <TaskVersionSelect classification={taskType && JOB_TYPE_CLASSIFICATION[taskType]} />
      </Form.Item>
      {taskType && JOB_TYPE_DBTYPE[taskType] && <SqlDatasourceField compact />}
      <Form.Item
        name="deployMode"
        help={false}
        {...(isFlink === true ? { className: "task-editor-flink-deploy" } : {})}
        rules={[{ required: true, message: t("taskForm.deployModeRequired") }]}
      >
        <ExecutionSelect
          aria-label={t("taskForm.deployMode")}
          placeholder={`${t("taskEditor.deployLabel")} *`}
          options={enumOptions(deployModes, "DeployMode", t)}
        />
      </Form.Item>
      <Form.Item name="execMode" help={false} rules={[{ required: true, message: t("taskForm.execModeRequired") }]}>
        <ExecutionSelect
          aria-label={t("taskForm.execMode")}
          placeholder={`${t("taskEditor.executionLabel")} *`}
          options={enumOptions(isFlink === true ? EXECUTION_MODES : (["BATCH"] as const), "ExecutionMode", t)}
        />
      </Form.Item>
    </Flex>
  );
}
