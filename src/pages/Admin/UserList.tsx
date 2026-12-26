import {
  CheckCircleOutlined,
  EditOutlined,
  MinusCircleOutlined,
  PlusOutlined,
  SettingOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import {
  Button,
  Form,
  type FormInstance,
  type FormListFieldData,
  Input,
  message,
  Modal,
  Select,
  Space,
  Tag,
} from "antd";
import type { TFunction } from "i18next";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { createUser, getUsers, updateUser, updateUserRoles } from "@/api/admin";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import RowActions from "@/components/RowActions";
import type { Role } from "@/constants/enums";
import { enumOptions, ROLES } from "@/constants/enums";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { ManagedUser } from "@/types/admin";
import { enumColor, statusColor } from "@/utils/statusColor";

import { buildWorkspaceRolePatch, buildWorkspaceRoles, type WorkspaceRoleEntry } from "./workspaceRoles";

/** Option for the workspace picker in the per-workspace role editor. */
interface WsOption {
  label: string;
  value: number;
}

const workspaceRoleOptions = ROLES.filter((role) => role !== "SUPER_ADMIN");

/** Renders the user's global role (UserRoles.global). */
function UserRoleTag({ roles }: { roles: ManagedUser["roles"] }) {
  const { t } = useTranslation();
  const global = roles.global;
  return global ? <Tag color={enumColor(global)}>{t(`enums.Role.${global}`)}</Tag> : <Tag>-</Tag>;
}

function UserStatusTag({ status }: { status: ManagedUser["status"] }) {
  const { t } = useTranslation();
  return <Tag color={statusColor(status)}>{t(`enums.UserStatus.${status}`)}</Tag>;
}

interface UserActionsCellProps {
  record: ManagedUser;
  onEdit: (record: ManagedUser) => void;
  onToggleStatus?: ((record: ManagedUser) => Promise<void>) | undefined;
}

function UserActionsCell({ record, onEdit, onToggleStatus }: UserActionsCellProps) {
  const { t } = useTranslation();
  const isActive = record.status === "NORMAL";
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
        ...(onToggleStatus
          ? [
              {
                key: "toggle",
                tooltip: isActive ? t("user2.disable") : t("user2.enable"),
                icon: isActive ? <StopOutlined /> : <CheckCircleOutlined />,
                danger: isActive,
                confirm: isActive
                  ? t("user2.disableConfirmDesc", { name: record.username })
                  : t("user2.enableConfirmDesc", { name: record.username }),
                onClick: () => void onToggleStatus(record),
              },
            ]
          : []),
      ]}
    />
  );
}

interface WorkspaceRoleRowProps {
  field: FormListFieldData;
  wsOptions: WsOption[];
  t: TFunction;
  onRemove: () => void;
}

/** One User.roles.workspaces entry: workspace select + role select. */
function WorkspaceRoleRow({ field, wsOptions, t, onRemove }: WorkspaceRoleRowProps) {
  return (
    <Space align="baseline" style={{ display: "flex", marginBottom: 8 }}>
      <Form.Item
        name={[field.name, "workspaceId"]}
        rules={[{ required: true, message: t("user2.selectWorkspace") }]}
        style={{ marginBottom: 0 }}
      >
        <Select placeholder={t("user2.selectWorkspace")} options={wsOptions} style={{ minWidth: 160 }} />
      </Form.Item>
      <Form.Item
        name={[field.name, "role"]}
        rules={[{ required: true, message: t("user2.rolesPlaceholder") }]}
        style={{ marginBottom: 0 }}
      >
        <Select
          placeholder={t("user2.rolesPlaceholder")}
          options={enumOptions(workspaceRoleOptions, "Role", t)}
          style={{ minWidth: 140 }}
        />
      </Form.Item>
      <MinusCircleOutlined onClick={onRemove} />
    </Space>
  );
}

interface UserFormModalProps {
  open: boolean;
  isEdit: boolean;
  canEditProfile: boolean;
  form: FormInstance<UserFormValues>;
  confirmLoading: boolean;
  wsOptions: WsOption[];
  onOk: () => void;
  onCancel: () => void;
}

function UserFormModal({
  open,
  isEdit,
  canEditProfile,
  form,
  confirmLoading,
  wsOptions,
  onOk,
  onCancel,
}: UserFormModalProps) {
  const { t } = useTranslation();
  return (
    <Modal
      title={isEdit ? t("user2.editTitle") : t("user2.addTitle")}
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={confirmLoading}
      destroyOnHidden
      data-testid="user-modal"
    >
      <Form form={form} layout="vertical" data-testid="user-form">
        <Form.Item
          name="username"
          label={t("user2.usernameLabel")}
          rules={[{ required: true, message: t("user2.usernamePlaceholder") }]}
        >
          <Input readOnly={!canEditProfile} placeholder={t("user2.usernamePlaceholder")} data-testid="input-username" />
        </Form.Item>
        <Form.Item
          name="email"
          label={t("user2.emailLabel")}
          rules={[
            { required: canEditProfile, message: t("user2.emailPlaceholder") },
            { type: "email", message: t("user2.emailInvalid") },
          ]}
        >
          <Input readOnly={!canEditProfile} placeholder={t("user2.emailPlaceholder")} data-testid="input-email" />
        </Form.Item>
        {!isEdit && (
          <Form.Item
            name="password"
            label={t("user2.passwordLabel")}
            rules={[{ required: true, message: t("user2.passwordPlaceholder") }]}
          >
            <Input.Password placeholder={t("user2.passwordPlaceholder")} data-testid="input-password" />
          </Form.Item>
        )}
        {canEditProfile && (
          <Form.Item name="globalRole" label={t("user2.rolesLabel")}>
            <Select
              placeholder={t("user2.rolesPlaceholder")}
              options={enumOptions(ROLES, "Role", t)}
              data-testid="select-roles"
            />
          </Form.Item>
        )}
        <WorkspaceRolesField wsOptions={wsOptions} />
      </Form>
    </Modal>
  );
}

function isFormValidationError(error: unknown): boolean {
  return error !== null && typeof error === "object" && "errorFields" in error;
}

/** One row of the `workspaceRoles` Form.List (see `WorkspaceRoleRow`). */
type UserFormValues = Omit<ManagedUser, "id" | "createTime" | "roles" | "status" | "email"> & {
  email?: string | undefined;
  globalRole?: Role | undefined;
  workspaceRoles?: WorkspaceRoleEntry[];
};

function useSharedWorkspaceOptions(): WsOption[] {
  const { t } = useTranslation();
  const actorRoles = useAuthStore((state) => state.user?.roles);
  const canEditProfile = actorRoles?.global === "SUPER_ADMIN";
  const workspaces = useWorkspaceStore((state) => state.workspaces);
  return workspaces
    .filter(
      (workspace) =>
        workspace.type !== "PERSONAL" && (canEditProfile || actorRoles?.workspaces?.[workspace.id] === "ADMIN"),
    )
    .map((workspace) => ({
      label: workspace.isDefault === true ? t("workspace.defaultName") : workspace.name,
      value: workspace.id,
    }));
}

async function saveUser(
  values: UserFormValues,
  editingUser: ManagedUser | null,
  sharedIds: ReadonlySet<number>,
  canEditProfile: boolean,
) {
  const { globalRole, workspaceRoles, email, ...fields } = values;
  const profile = { ...fields, ...(email === undefined ? {} : { email }) };
  const global = canEditProfile && globalRole !== editingUser?.roles.global ? globalRole : undefined;
  const globalPatch = global === undefined ? {} : { global };
  const edited = buildWorkspaceRoles(workspaceRoles, sharedIds);
  if (!editingUser) {
    await createUser({ ...profile, roles: { ...globalPatch, workspaces: edited }, status: "NORMAL" });
    return;
  }

  const workspaces = buildWorkspaceRolePatch(editingUser.roles.workspaces ?? {}, edited, sharedIds);
  if (canEditProfile) await updateUser(editingUser.id, profile);
  if (global !== undefined || Object.keys(workspaces).length > 0) {
    await updateUserRoles(editingUser.id, { ...globalPatch, workspaces });
  }
}

function useUserCrud() {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const actorRoles = useAuthStore((state) => state.user?.roles);
  const canEditProfile = actorRoles?.global === "SUPER_ADMIN";
  const wsOptions = useSharedWorkspaceOptions();
  const sharedIds = new Set(wsOptions.map(({ value }) => value));
  const [form] = Form.useForm<UserFormValues>();
  const invalidateUsers = () =>
    queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "admin", "users"] });

  const handleAdd = () => {
    setEditingUser(null);
    form.resetFields();
    setModalOpen(true);
  };

  const handleEdit = (record: ManagedUser) => {
    setEditingUser(record);
    form.setFieldsValue({
      username: record.username,
      email: record.email,
      globalRole: record.roles.global,
      workspaceRoles: Object.entries(record.roles.workspaces ?? {})
        .filter(([id]) => sharedIds.has(Number(id)))
        .map(([id, role]) => ({ workspaceId: Number(id), role })),
    });
    setModalOpen(true);
  };

  const handleModalOk = async () => {
    try {
      const scope = useWorkspaceStore.getState().scopeSignal;
      const values = await form.validateFields();
      if (scope.aborted) return;
      setConfirmLoading(true);
      await saveUser(values, editingUser, sharedIds, canEditProfile);
      message.success(t(editingUser ? "common.updateSuccess" : "common.createSuccess"));
      setModalOpen(false);
      form.resetFields();
      await invalidateUsers();
    } catch (error) {
      if (isFormValidationError(error)) return;
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleModalCancel = () => {
    setModalOpen(false);
    form.resetFields();
    setEditingUser(null);
  };

  const handleToggleStatus = async (record: ManagedUser) => {
    const newStatus = record.status === "NORMAL" ? "LOCKED" : "NORMAL";
    try {
      await updateUser(record.id, { status: newStatus });
      message.success(newStatus === "LOCKED" ? t("user2.disableSuccess") : t("user2.enableSuccess"));
      await invalidateUsers();
    } catch {
      // handled by the global interceptor toast
    }
  };

  return {
    modalOpen,
    canEditProfile,
    editingUser,
    confirmLoading,
    wsOptions,
    form,
    handleAdd,
    handleEdit,
    handleModalOk,
    handleModalCancel,
    handleToggleStatus,
  };
}

function useUserColumns(
  t: TFunction,
  onEdit: (record: ManagedUser) => void,
  onToggleStatus: ((record: ManagedUser) => Promise<void>) | undefined,
) {
  return useMemo<ProColumns<ManagedUser>[]>(
    () => [
      {
        title: t("user2.usernameLabel"),
        dataIndex: "username",
        key: "username",
        width: 190,
        ellipsis: true,
        fixed: "left",
      },
      { title: t("user2.emailLabel"), dataIndex: "email", key: "email", width: 250, ellipsis: true },
      {
        title: t("user2.rolesLabel"),
        dataIndex: "roles",
        key: "roles",
        width: 160,
        render: (_, row) => <UserRoleTag roles={row.roles} />,
      },
      {
        title: t("common.status"),
        dataIndex: "status",
        key: "status",
        width: 100,
        render: (_, row) => <UserStatusTag status={row.status} />,
      },
      {
        title: t("common.createTime"),
        dataIndex: "createTime",
        key: "createTime",
        width: 180,
        valueType: "dateTime",
        sorter: true,
      },
      {
        title: t("common.operation"),
        key: "action",
        width: 100,
        fixed: "right",
        render: (_, record) => <UserActionsCell record={record} onEdit={onEdit} onToggleStatus={onToggleStatus} />,
      },
    ],
    [t, onEdit, onToggleStatus],
  );
}

export default function UserList() {
  const { t } = useTranslation();
  const crud = useUserCrud();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10 });
  const usersQuery = useQuery(
    {
      queryKey: queryKeys.adminList(workspaceId, "users", pagination),
      queryFn: () => getUsers(pagination),
      enabled: workspaceId != null,
    },
    queryClient,
  );

  const columns = useUserColumns(t, crud.handleEdit, crud.canEditProfile ? crud.handleToggleStatus : undefined);

  return (
    <div data-testid="user-list">
      <ProTable<ManagedUser>
        headerTitle={
          <h1 className="app-page-title" style={{ margin: 0 }}>
            {t("user2.title")}
          </h1>
        }
        rowKey="id"
        columns={columns}
        dataSource={usersQuery.data?.data ?? []}
        loading={usersQuery.isFetching}
        search={false}
        options={{
          reload: false,
          density: false,
          setting: {
            draggable: false,
            children: (
              <Button type="text" aria-label={t("common.columnSettings")} icon={<SettingOutlined aria-hidden />} />
            ),
          },
        }}
        columnsState={{ defaultValue: { username: { fixed: "left" }, action: { fixed: "right", disable: true } } }}
        tableLayout="fixed"
        scroll={{ x: 980 }}
        toolBarRender={() => [
          <Button key="refresh" onClick={() => void usersQuery.refetch()}>
            {t("common.refresh")}
          </Button>,
          crud.canEditProfile && (
            <Button
              key="add"
              type="primary"
              icon={<PlusOutlined />}
              onClick={crud.handleAdd}
              data-testid="add-user-button"
            >
              {t("user2.addButton")}
            </Button>
          ),
        ]}
        pagination={{
          current: pagination.page,
          pageSize: pagination.pageSize,
          total: usersQuery.data?.total ?? 0,
          showSizeChanger: true,
          onChange: (page, pageSize) => {
            setPagination({ page, pageSize });
          },
        }}
      />
      <UserFormModal
        open={crud.modalOpen}
        isEdit={!!crud.editingUser}
        canEditProfile={crud.canEditProfile}
        form={crud.form}
        confirmLoading={crud.confirmLoading}
        wsOptions={crud.wsOptions}
        onOk={crud.handleModalOk}
        onCancel={crud.handleModalCancel}
      />
    </div>
  );
}

function WorkspaceRolesField({ wsOptions }: { wsOptions: WsOption[] }) {
  const { t } = useTranslation();
  return (
    <Form.Item label={t("user2.workspaceRolesLabel")} style={{ marginBottom: 0 }}>
      <Form.List name="workspaceRoles">
        {(fields, { add, remove }) => (
          <>
            {fields.map((field) => (
              <WorkspaceRoleRow
                key={field.key}
                field={field}
                wsOptions={wsOptions}
                t={t}
                onRemove={() => {
                  remove(field.name);
                }}
              />
            ))}
            <Button
              type="dashed"
              disabled={wsOptions.length === 0}
              size="small"
              onClick={() => {
                add();
              }}
              icon={<PlusOutlined />}
              block
            >
              {t("user2.addWorkspaceRole")}
            </Button>
          </>
        )}
      </Form.List>
    </Form.Item>
  );
}
