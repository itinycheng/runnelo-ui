import { Button, Flex, Tooltip } from "antd";
import { useTranslation } from "react-i18next";

import { TaskIcon } from "@/components/TaskIcon";
import type { JobType } from "@/constants/enums";
import { SIDEBAR_ITEM_SIZE } from "@/constants/layout";

const TASK_PALETTE_WIDTH = 48;
const TASK_PALETTE_ICON_SIZE = 28;

const PALETTE_TASKS = [
  { type: "FLINK_SQL", labelKey: "dag.palette.flink" },
  { type: "MYSQL_SQL", labelKey: "dag.palette.sql" },
  { type: "SUB_FLOW", labelKey: "enums.JobType.SUB_FLOW" },
  { type: "SHELL", labelKey: "enums.JobType.SHELL" },
  { type: "DEPENDENT", labelKey: "dag.palette.dependOn" },
  { type: "CONDITION", labelKey: "enums.JobType.CONDITION" },
] as const satisfies readonly { type: JobType; labelKey: string }[];

export function TaskSidebar() {
  const { t } = useTranslation();
  return (
    <Flex
      vertical
      align="center"
      className="workflow-task-palette"
      style={{
        width: TASK_PALETTE_WIDTH,
        flexShrink: 0,
        background: "var(--ant-color-bg-container)",
        borderInlineEnd: "1px solid var(--ant-color-border-secondary)",
        overflowY: "auto",
        paddingBlock: "var(--ant-padding-xs)",
        gap: 4,
      }}
    >
      {PALETTE_TASKS.map(({ type, labelKey }) => {
        const label = t(labelKey);
        return (
          <Tooltip key={type} title={label} placement="right">
            <Button
              aria-label={label}
              icon={<TaskIcon type={type} size={TASK_PALETTE_ICON_SIZE} />}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("application/reactflow-type", type);
                e.dataTransfer.setData("application/reactflow-label", t(`enums.JobType.${type}`));
                e.dataTransfer.effectAllowed = "move";
              }}
              style={{
                width: SIDEBAR_ITEM_SIZE,
                height: SIDEBAR_ITEM_SIZE,
                flexShrink: 0,
                padding: 0,
                cursor: "grab",
              }}
            />
          </Tooltip>
        );
      })}
    </Flex>
  );
}
