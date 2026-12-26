import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { Button, Form, type FormInstance, Input, Modal, Select, Tag } from "antd";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { createTag, deleteTag, getTags, updateTag } from "@/api/admin";
import { useWorkspacePageQuery } from "@/app/useWorkspacePageQuery";
import RowActions from "@/components/RowActions";
import { enumOptions, STATUSES, TAG_TYPES } from "@/constants/enums";
import type { Tag as TagModel } from "@/types/admin";
import { enumColor, statusColor } from "@/utils/statusColor";

import { useAdminCrud } from "./useAdminCrud";

function TagTypeTag({ type }: { type: TagModel["type"] }) {
  const { t } = useTranslation();
  return <Tag color={enumColor(type)}>{t(`enums.TagType.${type}`)}</Tag>;
}

function TagStatusTag({ status }: { status: TagModel["status"] }) {
  const { t } = useTranslation();
  return <Tag color={statusColor(status)}>{t(`enums.Status.${status}`)}</Tag>;
}

interface TagActionsCellProps {
  record: TagModel;
  onEdit: (record: TagModel) => void;
  onDelete: (id: string) => void;
}

function TagActionsCell({ record, onEdit, onDelete }: TagActionsCellProps) {
  const { t } = useTranslation();
  return (
    <RowActions
      actions={[
        {
          key: "edit",
          tooltip: t("common.edit"),
          icon: <EditOutlined />,
          onClick: () => {
            onEdit(record);
          },
        },
        {
          key: "delete",
          tooltip: t("common.delete"),
          icon: <DeleteOutlined />,
          danger: true,
          confirm: t("tag.deleteConfirmDesc", { name: record.name }),
          onClick: () => {
            onDelete(record.id);
          },
        },
      ]}
    />
  );
}

interface TagFormModalProps {
  open: boolean;
  isEdit: boolean;
  form: FormInstance;
  confirmLoading: boolean;
  onOk: () => void;
  onCancel: () => void;
}

function TagFormModal({ open, isEdit, form, confirmLoading, onOk, onCancel }: TagFormModalProps) {
  const { t } = useTranslation();
  return (
    <Modal
      title={isEdit ? t("tag.editTitle") : t("tag.addTitle")}
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={confirmLoading}
      destroyOnHidden
      data-testid="tag-modal"
    >
      <Form form={form} layout="vertical" data-testid="tag-form">
        <Form.Item name="name" label={t("common.name")} rules={[{ required: true, message: t("tag.namePlaceholder") }]}>
          <Input placeholder={t("tag.namePlaceholder")} data-testid="input-name" />
        </Form.Item>
        <Form.Item name="code" label={t("tag.code")}>
          <Input placeholder={t("tag.codePlaceholder")} data-testid="input-code" />
        </Form.Item>
        <Form.Item name="type" label={t("common.type")} rules={[{ required: true, message: t("tag.typePlaceholder") }]}>
          <Select
            placeholder={t("tag.typePlaceholder")}
            options={enumOptions(TAG_TYPES, "TagType", t)}
            data-testid="select-type"
          />
        </Form.Item>
        <Form.Item
          name="status"
          label={t("common.status")}
          rules={[{ required: true, message: t("tag.statusPlaceholder") }]}
        >
          <Select
            placeholder={t("tag.statusPlaceholder")}
            options={enumOptions(STATUSES, "Status", t)}
            data-testid="select-status"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function TagList() {
  const { t } = useTranslation();
  const crud = useAdminCrud("tags", {
    create: createTag,
    update: updateTag,
    remove: deleteTag,
    editValues: ({ name, code, type, status }: TagModel) => ({ name, code: code ?? "", type, status }),
  });
  const page = useWorkspacePageQuery("tags", getTags);

  const columns = useMemo<ProColumns<TagModel>[]>(
    () => [
      { title: t("common.name"), dataIndex: "name", key: "name", ellipsis: true },
      {
        title: t("common.type"),
        dataIndex: "type",
        key: "type",
        width: 120,
        render: (_, r) => <TagTypeTag type={r.type} />,
      },
      {
        title: t("common.status"),
        dataIndex: "status",
        key: "status",
        width: 100,
        render: (_, r) => <TagStatusTag status={r.status} />,
      },
      { title: t("common.createTime"), dataIndex: "createTime", key: "createTime", width: 180 },
      {
        title: t("common.operation"),
        key: "action",
        width: 150,
        render: (_, record) => <TagActionsCell record={record} onEdit={crud.handleEdit} onDelete={crud.handleDelete} />,
      },
    ],
    [t, crud.handleEdit, crud.handleDelete],
  );

  return (
    <div data-testid="tag-list">
      <ProTable<TagModel>
        headerTitle={t("tag.title")}
        rowKey="id"
        columns={columns}
        dataSource={page.data}
        loading={page.loading}
        search={false}
        toolBarRender={() => [
          <Button
            key="add"
            type="primary"
            icon={<PlusOutlined />}
            onClick={crud.handleAdd}
            data-testid="add-tag-button"
          >
            {t("tag.add")}
          </Button>,
        ]}
        pagination={{ ...page.pagination, total: page.total }}
      />
      <TagFormModal {...crud.modal} />
    </div>
  );
}
