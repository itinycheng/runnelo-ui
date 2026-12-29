import { App, Button, Form, Input, Modal, Select } from "antd";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import DefinitionFolderSelect, { type FolderOption } from "./DefinitionFolderSelect";
import { useJobFlowTypes } from "./useJobFlowTypes";

interface DialogProps {
  folder: FolderOption | undefined;
  onClose: () => void;
}

interface CreateFields {
  name: string;
  type: string;
  folder: FolderOption;
}

export default function DefinitionCreateDialog({ folder, onClose }: DialogProps) {
  const { message } = App.useApp();
  const { options, isLoading, isError, refetch } = useJobFlowTypes();
  const { t } = useTranslation();
  const formId = useId();
  const [form] = Form.useForm<CreateFields>();
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const workspaceId = useWorkspaceStore((state) => state.currentId);

  const create = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const values = await form.validateFields();
      if (workspaceId == null || workspaceId !== useWorkspaceStore.getState().currentId) return;
      await useJobStore.getState().createWorkflow(values.name.trim(), values.folder.value, values.type);
      void message.success(t("workflowForm.saveSuccess"));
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
      title={t("workflow.newTask")}
      confirmLoading={saving}
      cancelButtonProps={{ disabled: saving }}
      onOk={() => void create()}
      onCancel={() => {
        if (!inFlight.current) onClose();
      }}
    >
      <Form name={formId} form={form} layout="vertical" initialValues={{ folder }}>
        <Form.Item
          name="type"
          label={t("common.type")}
          rules={[{ required: true }]}
          {...(isError ? { validateStatus: "error", help: t("studioCreate.loadTypesFailed") } : {})}
        >
          <Select options={options} loading={isLoading} showSearch={{ optionFilterProp: "label" }} />
        </Form.Item>
        {isError && (
          <Button type="link" onClick={() => void refetch()}>
            {t("common.retry")}
          </Button>
        )}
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
