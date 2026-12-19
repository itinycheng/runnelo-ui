import {
  AppstoreOutlined,
  LogoutOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Button, ConfigProvider, Dropdown, Flex, type MenuProps, Space, Tag, Typography } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import type { Permission, Role } from "@/constants/enums";
import { LOGIN_PATH } from "@/router/paths";
import { useAuthPermissions, useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { compactMenuTheme } from "@/theme";
import type { Workspace } from "@/types/workspace";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { enumColor } from "@/utils/statusColor";

const MENU_CONTENT_WIDTH = 260;

interface WorkspaceRoleEntry {
  id: number;
  name: string;
  role: Role;
}

function workspaceLabel(workspace: Workspace, t: (key: string) => string): string {
  return workspace.isDefault === true ? t("workspace.defaultName") : workspace.name;
}

function RoleRow({ label, role }: { label: string; role: Role }) {
  const { t } = useTranslation();
  return (
    <Flex align="center" gap={12}>
      <Typography.Text type="secondary" style={{ minWidth: 84 }}>
        {label}
      </Typography.Text>
      <Tag color={enumColor(role)}>{t(`enums.Role.${role}`)}</Tag>
    </Flex>
  );
}

function RolesLabel({
  globalRole,
  workspaceRole,
}: {
  globalRole?: Role | undefined;
  workspaceRole?: Role | undefined;
}) {
  const { t } = useTranslation();
  return (
    <Flex vertical gap={4}>
      {workspaceRole && <RoleRow label={t("user.currentRole")} role={workspaceRole} />}
      {globalRole && <RoleRow label={t("user.globalRole")} role={globalRole} />}
    </Flex>
  );
}

function PermissionsSection({ permissions }: { permissions: Permission[] }) {
  const { t } = useTranslation();
  return (
    <Flex vertical gap={4} style={{ maxWidth: MENU_CONTENT_WIDTH }}>
      <Typography.Text type="secondary">
        <SafetyCertificateOutlined /> {t("user.permissionsCount", { count: permissions.length })}
      </Typography.Text>
      <Space size={4} wrap>
        {permissions.map((perm) => (
          <Tag key={perm} color={enumColor(perm)}>
            {t(`enums.Permission.${perm}`)}
          </Tag>
        ))}
      </Space>
    </Flex>
  );
}

function OtherWorkspacesSection({ entries }: { entries: WorkspaceRoleEntry[] }) {
  const { t } = useTranslation();
  return (
    <Flex vertical align="flex-start" gap={4} style={{ maxWidth: MENU_CONTENT_WIDTH }}>
      <Typography.Text type="secondary">
        <AppstoreOutlined /> {t("user.otherWorkspaces")}
      </Typography.Text>
      {entries.map(({ id, name, role }) => (
        <Tag key={id} color={enumColor(role)}>
          {name} · {t(`enums.Role.${role}`)}
        </Tag>
      ))}
    </Flex>
  );
}

function buildMenuItems({
  username,
  globalRole,
  workspaceRole,
  effectivePermissions,
  otherWorkspaceRoles,
  onLogout,
  t,
}: {
  username: string;
  globalRole?: Role | undefined;
  workspaceRole?: Role | undefined;
  effectivePermissions: Permission[];
  otherWorkspaceRoles: WorkspaceRoleEntry[];
  onLogout: () => void;
  t: (key: string) => string;
}): NonNullable<MenuProps["items"]> {
  return [
    {
      key: "info",
      type: "group",
      label: (
        <Typography.Text strong>
          <UserOutlined /> {username}
        </Typography.Text>
      ),
    },
    ...(globalRole || workspaceRole
      ? [
          {
            key: "roles",
            disabled: true,
            label: <RolesLabel globalRole={globalRole} workspaceRole={workspaceRole} />,
          },
        ]
      : []),
    ...(effectivePermissions.length > 0
      ? [{ key: "permissions", disabled: true, label: <PermissionsSection permissions={effectivePermissions} /> }]
      : []),
    ...(otherWorkspaceRoles.length > 0
      ? [
          { type: "divider" as const },
          {
            key: "other-workspaces",
            disabled: true,
            label: <OtherWorkspacesSection entries={otherWorkspaceRoles} />,
          },
        ]
      : []),
    { type: "divider" as const },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: t("user.logout"),
      danger: true,
      onClick: onLogout,
    },
  ];
}

export default function UserAvatar() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentId);
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const effectivePermissions = useAuthPermissions();
  const navigate = useNavigate();
  const { t } = useTranslation();

  if (!user) return null;
  const handleLogout = async () => {
    const redirectUrl = await logout();
    if (isNonEmptyString(redirectUrl)) window.location.assign(redirectUrl);
    else void navigate(LOGIN_PATH);
  };
  const globalRole = user.roles.global;
  const roleForWorkspace = (id: number) => user.roles.workspaces?.[id] ?? globalRole;
  const workspaceRole = currentWorkspaceId != null ? roleForWorkspace(currentWorkspaceId) : undefined;
  const otherWorkspaceRoles: WorkspaceRoleEntry[] = workspaces.flatMap((workspace) => {
    if (workspace.id === currentWorkspaceId) return [];
    const role = roleForWorkspace(workspace.id);
    return role ? [{ id: workspace.id, name: workspaceLabel(workspace, t), role }] : [];
  });
  const accountLabel = `${t("user.account")}: ${user.username}`;
  const items = buildMenuItems({
    username: user.username,
    globalRole,
    workspaceRole,
    effectivePermissions,
    otherWorkspaceRoles,
    onLogout: () => void handleLogout(),
    t,
  });

  return (
    <ConfigProvider theme={compactMenuTheme}>
      <Dropdown menu={{ items }} trigger={["click"]} placement="bottomRight">
        <Button type="text" shape="circle" icon={<UserOutlined />} aria-label={accountLabel} />
      </Dropdown>
    </ConfigProvider>
  );
}
