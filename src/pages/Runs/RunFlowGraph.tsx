import "@xyflow/react/dist/style.css";

import { FullscreenExitOutlined, FullscreenOutlined } from "@ant-design/icons";
import { type Edge, type Node } from "@xyflow/react";
import { Button, Tooltip } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { EnvironmentWatermark } from "@/components/EnvironmentIdentity";
import { FlowCanvas } from "@/components/FlowCanvas";
import { useThemeStore } from "@/stores/themeStore";
import { APP_APPEARANCE } from "@/theme";
import type { FlowRunGraph } from "@/types/run";

interface RunFlowGraphProps {
  graph: FlowRunGraph;
  onNodeClick?: (nodeId: string) => void;
}

/** Read-only DAG of a flow run — reuses the Studio canvas + node components, with
 *  each node colored by its run status. A fullscreen toggle helps view large DAGs. */
export function RunFlowGraph({ graph, onNodeClick }: RunFlowGraphProps) {
  const { t } = useTranslation();
  const dark = useThemeStore((state) => state.appearance !== APP_APPEARANCE.LIGHT);
  const [full, setFull] = useState(false);
  const fullscreenLabel = t(full ? "runs.exitFullscreen" : "runs.fullscreen");

  useEffect(() => {
    if (!full) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFull(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, [full]);

  const nodes = useMemo<Node[]>(
    () =>
      graph.nodes.map((n) => ({
        id: n.id,
        type: "taskNode",
        position: { x: n.x, y: n.y },
        data: { label: n.label, taskType: n.type, status: n.status },
      })),
    [graph],
  );
  const edges = useMemo<Edge[]>(
    () => graph.edges.map((e, i) => ({ id: `e-${String(i)}`, source: e.source, target: e.target, type: "status" })),
    [graph],
  );

  return (
    <div className="run-flow-graph" data-fullscreen={full}>
      <FlowCanvas
        nodes={nodes}
        edges={edges}
        colorMode={dark ? APP_APPEARANCE.DARK : APP_APPEARANCE.LIGHT}
        readOnly
        onNodeClick={(_, node) => onNodeClick?.(node.id)}
      />
      <Tooltip title={fullscreenLabel}>
        <Button
          size="small"
          aria-label={fullscreenLabel}
          icon={full ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
          onClick={() => {
            setFull((f) => !f);
          }}
          className="run-flow-graph-toggle"
        />
      </Tooltip>
      {full && <EnvironmentWatermark />}
    </div>
  );
}
