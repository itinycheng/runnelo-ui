import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { Button, Form, type FormInstance, Input, InputNumber, Modal, Select, Tag } from "antd";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { createWorker, deleteWorker, getWorkers, updateWorker } from "@/api/admin";
import { useWorkspacePageQuery } from "@/app/useWorkspacePageQuery";
import { DynamicListEditor } from "@/components/form";
import RowActions from "@/components/RowActions";
import { enumOptions, WORKER_STATUSES } from "@/constants/enums";
import type { Worker } from "@/types/admin";
import type { EnvironmentSpec } from "@/types/entities";
import { statusColor } from "@/utils/statusColor";

import { useAdminCrud } from "./useAdminCrud";

function WorkerStatusTag({ role }: { role: Worker["role"] }) {
  const { t } = useTranslation();
  return <Tag color={statusColor(role)}>{t(`enums.WorkerStatus.${role}`)}</Tag>;
}

/** Key/value editor for a worker's environment specs (EnvironmentSpec[]). */
function EnvironmentsEditor({
  value,
  onChange,
}: {
  value?: EnvironmentSpec[];
  onChange?: (v: EnvironmentSpec[]) => void;
}) {
  const { t } = useTranslation();
  return (
    <DynamicListEditor<EnvironmentSpec>
      value={value}
      onChange={onChange}
      newItem={() => ({ name: "", value: "" })}
      renderItem={(item, onItemChange) => (
        <>
          <Input
            placeholder={t("worker.envName")}
            value={item.name}
            onChange={(e) => {
              onItemChange({ ...item, name: e.target.value });
            }}
          />
          <Input
            placeholder={t("worker.envValue")}
            value={item.value}
            onChange={(e) => {
              onItemChange({ ...item, value: e.target.value });
            }}
          />
        </>
      )}
    />
  );
}

interface WorkerActionsCellProps {
  record: Worker;
  onEdit: (record: Worker) => void;
  onDelete: (id: string) => void;
}

function WorkerActionsCell({ record, onEdit, onDelete }: WorkerActionsCellProps) {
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
          confirm: t("worker.deleteConfirmDesc", { name: record.name }),
          onClick: () => {
            onDelete(record.id);
          },
        },
      ]}
    />
  );
}

interface WorkerFormModalProps {
  open: boolean;
  isEdit: boolean;
  form: FormInstance;
  confirmLoading: boolean;
  onOk: () => void;
  onCancel: () => void;
}

function WorkerFormModal({ open, isEdit, form, confirmLoading, onOk, onCancel }: WorkerFormModalProps) {
  const { t } = useTranslation();
  return (
    <Modal
      title={isEdit ? t("worker.editTitle") : t("worker.addTitle")}
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={confirmLoading}
      destroyOnHidden
      data-testid="worker-modal"
    >
      <Form form={form} layout="vertical" data-testid="worker-form">
        <Form.Item
          name="name"
          label={t("common.name")}
          rules={[{ required: true, message: t("worker.namePlaceholder") }]}
        >
          <Input placeholder={t("worker.namePlaceholder")} data-testid="input-name" />
        </Form.Item>
        <Form.Item name="ip" label={t("worker.ip")} rules={[{ required: true, message: t("worker.ipPlaceholder") }]}>
          <Input placeholder={t("worker.ipPlaceholder")} data-testid="input-ip" />
        </Form.Item>
        <Form.Item
          name="port"
          label={t("worker.port")}
          rules={[{ required: true, message: t("worker.portPlaceholder") }]}
        >
          <Input placeholder={t("worker.portPlaceholder")} data-testid="input-port" />
        </Form.Item>
        <Form.Item name="grpcPort" label={t("worker.grpcPort")}>
          <InputNumber min={1} max={65535} style={{ width: "100%" }} data-testid="input-grpc-port" />
        </Form.Item>
        <Form.Item
          name="role"
          label={t("common.status")}
          rules={[{ required: true, message: t("worker.statusPlaceholder") }]}
        >
          <Select
            placeholder={t("worker.statusPlaceholder")}
            options={enumOptions(WORKER_STATUSES, "WorkerStatus", t)}
            data-testid="select-status"
          />
        </Form.Item>
        <Form.Item name="desc" label={t("common.description")}>
          <Input.TextArea placeholder={t("worker.descriptionPlaceholder")} rows={2} data-testid="input-description" />
        </Form.Item>
        <Form.Item name="environments" label={t("worker.environments")}>
          <EnvironmentsEditor />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function WorkerList() {
  const { t } = useTranslation();
  const crud = useAdminCrud("workers", {
    create: createWorker,
    update: updateWorker,
    remove: deleteWorker,
    editValues: ({ name, ip, port, grpcPort, role, desc, environments }: Worker) => ({
      name,
      ip,
      port,
      grpcPort,
      role,
      desc: desc ?? "",
      environments: environments ?? [],
    }),
  });
  const page = useWorkspacePageQuery("workers", getWorkers);

  const columns = useMemo<ProColumns<Worker>[]>(
    () => [
      { title: t("common.name"), dataIndex: "name", key: "name", ellipsis: true },
      { title: t("worker.ip"), dataIndex: "ip", key: "ip", width: 160 },
      { title: t("worker.port"), dataIndex: "port", key: "port", width: 90 },
      { title: t("worker.grpcPort"), dataIndex: "grpcPort", key: "grpcPort", width: 100 },
      {
        title: t("common.status"),
        dataIndex: "role",
        key: "role",
        width: 100,
        render: (_, r) => <WorkerStatusTag role={r.role} />,
      },
      { title: t("common.description"), dataIndex: "desc", key: "desc", ellipsis: true },
      {
        title: t("common.operation"),
        key: "action",
        width: 150,
        render: (_, record) => (
          <WorkerActionsCell record={record} onEdit={crud.handleEdit} onDelete={crud.handleDelete} />
        ),
      },
    ],
    [t, crud.handleEdit, crud.handleDelete],
  );

  return (
    <div data-testid="worker-list">
      <ProTable<Worker>
        headerTitle={t("worker.title")}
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
            data-testid="add-worker-button"
          >
            {t("worker.add")}
          </Button>,
        ]}
        pagination={{ ...page.pagination, total: page.total }}
      />
      <WorkerFormModal {...crud.modal} />
    </div>
  );
}
