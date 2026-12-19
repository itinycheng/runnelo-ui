import { Form, Input, Modal, Select } from "antd";
import { useEffect, useId } from "react";
import { useTranslation } from "react-i18next";

interface GroupEditModalProps {
  open: boolean;
  /** "create" for a new group, "rename" for an existing one. */
  mode: "create" | "rename";
  initialName?: string | undefined;
  confirmLoading?: boolean;
  parentFolder?: {
    value: string;
    options: { value: string; label: string }[];
    loading: boolean;
    onChange: (id: string) => void;
  };
  siblingNames?: string[] | undefined;
  onOk: (name: string) => void | Promise<void>;
  onCancel: () => void;
}

const EMPTY: string[] = [];

export function GroupEditModal({
  open,
  mode,
  initialName = "",
  confirmLoading = false,
  parentFolder,
  siblingNames = EMPTY,
  onOk,
  onCancel,
}: GroupEditModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<{ name: string }>();
  const parentSelectId = useId();

  useEffect(() => {
    if (open) form.setFieldsValue({ name: initialName });
  }, [open, initialName, form]);

  const handleOk = async () => {
    const { name } = await form.validateFields();
    await onOk(name.trim());
  };

  return (
    <Modal
      title={t(mode === "create" ? "workflow.addGroup" : "workflow.renameGroup")}
      open={open}
      confirmLoading={confirmLoading}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
      data-testid="group-edit-modal"
    >
      <Form form={form} layout="vertical" preserve={false} disabled={confirmLoading}>
        {parentFolder && (
          <Form.Item htmlFor={parentSelectId} label={t("workflow.parentFolder")}>
            <Select
              id={parentSelectId}
              value={parentFolder.value}
              options={parentFolder.options}
              loading={parentFolder.loading}
              onChange={(id) => {
                parentFolder.onChange(id);
                form.setFields([{ name: "name", errors: [] }]);
              }}
            />
          </Form.Item>
        )}
        <Form.Item
          name="name"
          label={t("workflow.groupName")}
          rules={[
            { required: true, whitespace: true, message: t("workflow.groupNameRequired") },
            {
              validator: (_, value: string) => {
                const v = (typeof value === "string" ? value : "").trim();
                return v && siblingNames.includes(v)
                  ? Promise.reject(new Error(t("workflow.groupNameDuplicate")))
                  : Promise.resolve();
              },
            },
          ]}
        >
          <Input
            autoFocus
            maxLength={64}
            placeholder={t("workflow.groupNamePlaceholder")}
            onPressEnter={handleOk}
            data-testid="group-name-input"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
