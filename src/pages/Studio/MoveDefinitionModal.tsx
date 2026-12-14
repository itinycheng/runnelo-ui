import { Form, Modal } from "antd";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import DefinitionFolderSelect, { type FolderOption } from "./DefinitionFolderSelect";

interface MoveDefinitionModalProps {
  open: boolean;
  /** Current folder of the definition, preselected as the destination. */
  current?: FolderOption | undefined;
  confirmLoading?: boolean;
  onOk: (folder: FolderOption) => void | Promise<void>;
  onCancel: () => void;
}

interface MoveFields {
  folder: FolderOption;
}

/** Pick another Explorer folder for a workflow definition. */
export default function MoveDefinitionModal({
  open,
  current,
  confirmLoading = false,
  onOk,
  onCancel,
}: MoveDefinitionModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<MoveFields>();

  useEffect(() => {
    if (open) form.setFieldsValue({ ...(current === undefined ? {} : { folder: current }) });
  }, [open, current, form]);

  const handleOk = async () => {
    const { folder } = await form.validateFields();
    await onOk(folder);
  };

  return (
    <Modal
      title={t("definitions.moveTitle")}
      open={open}
      confirmLoading={confirmLoading}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item name="folder" label={t("definitions.moveTarget")} rules={[{ required: true }]}>
          <DefinitionFolderSelect />
        </Form.Item>
      </Form>
    </Modal>
  );
}
