import { Form, message } from "antd";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useInvalidateWorkspaceList } from "@/app/useWorkspacePageQuery";

interface CrudActions<Row extends { id: string | number }, Values> {
  create: (values: Values) => Promise<unknown>;
  update: (id: Row["id"], values: Values) => Promise<unknown>;
  remove: (id: Row["id"]) => Promise<unknown>;
  editValues: (record: Row) => NoInfer<Values>;
}

export function useAdminCrud<Row extends { id: string | number }, Values>(
  resource: string,
  { create, update, remove, editValues }: CrudActions<Row, Values>,
) {
  const { t } = useTranslation();
  const invalidate = useInvalidateWorkspaceList(resource);
  const [form] = Form.useForm<Values>();
  const [dialog, setDialog] = useState<{ record?: Row }>();
  const [confirmLoading, setConfirmLoading] = useState(false);
  const saving = useRef(false);
  const record = dialog?.record;

  const handleAdd = () => {
    if (saving.current) return;
    form.resetFields();
    setDialog({});
  };
  const handleEdit = (row: Row) => {
    if (saving.current) return;
    // Ant Design's recursive partial type narrows unknown values inside JSON fields.
    form.setFieldsValue(editValues(row) as Parameters<typeof form.setFieldsValue>[0]);
    setDialog({ record: row });
  };
  const close = () => {
    setDialog(undefined);
    form.resetFields();
  };
  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    setConfirmLoading(true);
    try {
      const values = await form.validateFields();
      if (record) await update(record.id, values);
      else await create(values);
      message.success(t(record ? "common.updateSuccess" : "common.createSuccess"));
      close();
      await invalidate();
    } catch {
      // The form shows validation errors and the request layer reports API errors.
    } finally {
      saving.current = false;
      setConfirmLoading(false);
    }
  };
  const handleDelete = async (id: Row["id"]) => {
    try {
      await remove(id);
      message.success(t("common.deleteSuccess"));
      await invalidate();
    } catch {
      // The request layer reports API errors.
    }
  };

  return {
    modal: {
      open: dialog !== undefined,
      isEdit: record !== undefined,
      form,
      confirmLoading,
      onOk: save,
      onCancel: () => {
        if (!saving.current) close();
      },
    },
    handleAdd,
    handleEdit,
    handleDelete,
  };
}
