import {
  BaseEdge,
  EdgeLabelRenderer,
  type EdgeProps,
  getSmoothStepPath,
  Handle,
  type NodeProps,
  Position,
} from "@xyflow/react";
import { type CSSProperties, Fragment, useState } from "react";
import { useTranslation } from "react-i18next";

import { TaskIcon } from "@/components/TaskIcon";
import { EXECUTION_STATUSES } from "@/constants/enums";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { EXECUTION_STATUS_VISUALS, STATUS_TOKEN_COLOR } from "@/utils/statusColor";

import { TASK_NODE_HEIGHT, TASK_NODE_MAX_WIDTH, TASK_PORTS } from "./constants";

/** Runtime status accents are used by the read-only run graph. */
const RUN_STATUS_COLOR: Record<string, string> = {
  success: STATUS_TOKEN_COLOR.success,
  failed: STATUS_TOKEN_COLOR.error,
  running: STATUS_TOKEN_COLOR.info,
  killed: STATUS_TOKEN_COLOR.warning,
  waiting: STATUS_TOKEN_COLOR.neutral,
};

function resolveRunStatusColor(status: string | undefined): string | undefined {
  if (!isNonEmptyString(status)) return undefined;
  const visuals: Partial<Record<string, { color: string }>> = EXECUTION_STATUS_VISUALS;
  return visuals[status]?.color ?? RUN_STATUS_COLOR[status];
}

function edgeCondition(data: EdgeProps["data"]) {
  const raw = data?.["expectedStatus"] ?? data?.["status"];
  if (typeof raw !== "string") return undefined;
  const status = raw.toUpperCase();
  return EXECUTION_STATUSES.find((value) => value === status);
}

export function StatusEdge(props: EdgeProps) {
  const { t } = useTranslation();
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, markerEnd, data } = props;
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 0,
    offset: 8,
  });
  const condition = edgeCondition(data);
  const labelOffset = Math.abs(sourceX - targetX) < 8 ? "translate(6px, -50%)" : "translate(-50%, calc(-100% - 4px))";

  return (
    <>
      <BaseEdge path={edgePath} style={style} {...(markerEnd === undefined ? {} : { markerEnd: markerEnd })} />
      {condition && (
        <EdgeLabelRenderer>
          <div
            className="flow-edge-condition"
            data-condition={condition}
            style={{ transform: `translate(${String(labelX)}px, ${String(labelY)}px) ${labelOffset}` }}
          >
            {t("dag.branchWhen", { status: t(`enums.ExecutionStatus.${condition}`) })}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

function TaskPorts({ isConnectable }: Pick<NodeProps, "isConnectable">) {
  return Object.values(Position).map((position) => {
    const ports = TASK_PORTS[position];
    return (
      <Fragment key={position}>
        <Handle
          type="source"
          position={position}
          id={ports.source}
          className="flow-task-port"
          isConnectable={isConnectable && ports.interactive === "source"}
        />
        <Handle
          type="target"
          position={position}
          id={ports.target}
          className="flow-task-port"
          isConnectable={isConnectable && ports.interactive === "target"}
        />
      </Fragment>
    );
  });
}

export function TaskNode({ data, isConnectable }: NodeProps) {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const label = data["label"] as string;
  const desc = data["description"] as string | undefined;
  const priority = data["priority"] as string | undefined;
  const taskType = data["taskType"] as string | undefined;
  const statusColor = resolveRunStatusColor(data["status"] as string | undefined);

  return (
    <div
      className="flow-task-node"
      onMouseEnter={() => {
        setHovered(true);
      }}
      onMouseLeave={() => {
        setHovered(false);
      }}
      style={
        { height: TASK_NODE_HEIGHT, maxWidth: TASK_NODE_MAX_WIDTH, "--flow-node-status": statusColor } as CSSProperties
      }
    >
      <TaskPorts isConnectable={isConnectable} />
      {isNonEmptyString(statusColor) && <span className="flow-task-node-status" aria-hidden />}
      <TaskIcon type={taskType} size={20} />
      <span className="flow-task-node-label" title={label}>
        {label}
      </span>
      {hovered && (isNonEmptyString(desc) || isNonEmptyString(priority) || isNonEmptyString(taskType)) && (
        <div className="flow-task-node-details nodrag nopan">
          {isNonEmptyString(taskType) && (
            <div>
              {t("common.type")}: {t(`enums.JobType.${taskType}`, { defaultValue: taskType })}
            </div>
          )}
          {isNonEmptyString(priority) && (
            <div>
              {t("dag.priority")}: {priority}
            </div>
          )}
          {isNonEmptyString(desc) && <div>{desc}</div>}
        </div>
      )}
    </div>
  );
}
