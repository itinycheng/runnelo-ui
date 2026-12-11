import { Form, Input, message, Modal, Select } from "antd";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { JobType } from "@/constants/enums";
import { definitionTypeOptions } from "@/pages/Studio/tasks/registry";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import DefinitionFolderSelect, { type FolderOption } from "./DefinitionFolderSelect";
import { newTaskDraft } from "./newTaskDraft";

type DefinitionType = JobType | "workflow";

export interface DefinitionCreateRequest {
  type?: DefinitionType;
  folder?: FolderOption;
  flowId?: number | undefined;
}

interface CreateFields {
  name: string;
  type: DefinitionType;
  folder: FolderOption;
}

export default function DefinitionCreateDialog({
  request,
  onClose,
}: {
  request: DefinitionCreateRequest;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const formId = useId();
  const [form] = Form.useForm<CreateFields>();
  const [messageApi, contextHolder] = message.useMessage();
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const type = Form.useWatch((values: Partial<CreateFields>) => values.type, form) ?? request.type;
  const title =
    type === "workflow"
      ? t("workflow.addWorkflow")
      : type
        ? t("studioCreate.title", { type: t(`enums.JobType.${type}`) })
        : t("studioCreate.byType");

  const create = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const values = await form.validateFields();
      if (workspaceId == null || workspaceId !== useWorkspaceStore.getState().currentId) return;
      const name = values.name.trim();
      const { createWorkflow, openTaskDraft } = useJobStore.getState();
      if (values.type === "workflow") {
        await createWorkflow(name, values.folder.value);
        void messageApi.success(t("workflowForm.saveSuccess"));
      } else {
        openTaskDraft(newTaskDraft(name, values.type, request.flowId), values.folder.value);
      }
      onClose();
    } catch {
      // Field validation and the shared request layer show their respective errors.
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={title}
      okText={t(type === "workflow" ? "common.ok" : "studioCreate.openEditor")}
      confirmLoading={saving}
      cancelButtonProps={{ disabled: saving }}
      onOk={() => void create()}
      onCancel={() => {
        if (!inFlight.current) onClose();
      }}
    >
      {contextHolder}
      <Form name={formId} form={form} layout="vertical" initialValues={request}>
        <Form.Item name="type" label={t("common.type")} hidden={Boolean(request.type)} rules={[{ required: true }]}>
          <Select
            options={definitionTypeOptions(t)}
            showSearch={{ optionFilterProp: "label" }}
            styles={{ popup: { listItem: { fontWeight: 400 } } }}
          />
        </Form.Item>
        <Form.Item name="name" label={t("common.name")} rules={[{ required: true, whitespace: true }]}>
          <Input autoFocus maxLength={64} onPressEnter={() => void create()} />
        </Form.Item>
        <Form.Item name="folder" label={t("studioCreate.folder")} rules={[{ required: true }]}>
          <DefinitionFolderSelect />
        </Form.Item>
      </Form>
    </Modal>
  );
}
