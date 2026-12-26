import "./FlowCanvas.css";

import {
  Background,
  type ColorMode,
  type Connection,
  ConnectionLineType,
  Controls,
  type Edge,
  type EdgeMouseHandler,
  MiniMap,
  type Node,
  type NodeMouseHandler,
  type OnEdgesChange,
  type OnNodesChange,
  ReactFlow,
  type ReactFlowInstance,
} from "@xyflow/react";
import { ConfigProvider, Dropdown, type MenuProps } from "antd";
import type React from "react";
import { useId, useMemo } from "react";

import { compactMenuTheme } from "@/theme";

import { DEFAULT_FLOW_EDGE, type FlowDirection } from "./constants";
import { StatusEdge, TaskNode } from "./nodes";
import { routeCanvasEdges } from "./routing";

/**
 * Shared DAG canvas used by both the Studio editor and the read-only run graph.
 * Node/edge styling is baked in (unified app-wide via {@link TaskNode}/{@link StatusEdge}).
 * The owning page controls the graph through props and event callbacks.
 */
const edgeTypes = { status: StatusEdge };
const nodeTypes = { taskNode: TaskNode };

function CanvasEmptyState({ children }: { children?: React.ReactNode }) {
  const hasChildren = Boolean(children);
  if (!hasChildren) return null;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 3,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      {children}
    </div>
  );
}

function CanvasContextMenu({
  contextMenu,
  nodeMenuItems,
  edgeMenuItems,
  onMenuClick,
}: Pick<FlowCanvasProps, "contextMenu" | "nodeMenuItems" | "edgeMenuItems" | "onMenuClick">) {
  if (!contextMenu) return null;
  return (
    <ConfigProvider theme={compactMenuTheme}>
      <Dropdown
        open
        menu={{
          items: (contextMenu.type === "node" ? nodeMenuItems : edgeMenuItems) ?? [],
          onClick: ({ key }) => onMenuClick?.(key),
        }}
        styles={{ root: { position: "fixed" } }}
      >
        <div style={{ position: "absolute", left: contextMenu.x, top: contextMenu.y, width: 1, height: 1 }} />
      </Dropdown>
    </ConfigProvider>
  );
}

export interface FlowCanvasProps {
  nodes: Node[];
  edges: Edge[];
  style?: React.CSSProperties;
  colorMode?: ColorMode;
  /** Fixed source and target port direction used for the workflow layout. */
  connectionDirection?: FlowDirection;
  /** Read-only mode disables dragging, connecting, and context menus in the run graph. */
  readOnly?: boolean;
  onNodeClick?: NodeMouseHandler;
  /** On-canvas widgets (defaults on). */
  showMiniMap?: boolean;
  showControls?: boolean;
  showBackground?: boolean;
  /** Centered non-interactive guidance rendered when the owning surface has no graph data. */
  emptyContent?: React.ReactNode;
  flowRef?: React.RefObject<HTMLDivElement | null>;
  onNodesChange?: OnNodesChange;
  onEdgesChange?: OnEdgesChange;
  onConnect?: (params: Connection) => void;
  onNodeContextMenu?: NodeMouseHandler;
  onEdgeContextMenu?: EdgeMouseHandler;
  onPaneClick?: () => void;
  onNodeDoubleClick?: NodeMouseHandler;
  onInit?: (instance: ReactFlowInstance) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: ((e: React.DragEvent) => void) | undefined;
  contextMenu?: { type: "node" | "edge"; id: string; x: number; y: number } | null | undefined;
  nodeMenuItems?: MenuProps["items"];
  edgeMenuItems?: MenuProps["items"];
  onMenuClick?: ((key: string) => void) | undefined;
}

function canvasCallbacks({
  colorMode,
  onNodesChange,
  onEdgesChange,
  onNodeClick,
  onPaneClick,
  onInit,
}: Pick<FlowCanvasProps, "colorMode" | "onNodesChange" | "onEdgesChange" | "onNodeClick" | "onPaneClick" | "onInit">) {
  return {
    ...(colorMode === undefined ? {} : { colorMode }),
    ...(onNodesChange === undefined ? {} : { onNodesChange }),
    ...(onEdgesChange === undefined ? {} : { onEdgesChange }),
    ...(onNodeClick === undefined ? {} : { onNodeClick }),
    ...(onPaneClick === undefined ? {} : { onPaneClick }),
    ...(onInit === undefined ? {} : { onInit }),
  };
}

function canvasEditingCallbacks({
  onConnect,
  onNodeContextMenu,
  onEdgeContextMenu,
  onNodeDoubleClick,
  onDragOver,
  onDrop,
}: Pick<
  FlowCanvasProps,
  "onConnect" | "onNodeContextMenu" | "onEdgeContextMenu" | "onNodeDoubleClick" | "onDragOver" | "onDrop"
>) {
  return {
    ...(onConnect === undefined ? {} : { onConnect }),
    ...(onNodeContextMenu === undefined ? {} : { onNodeContextMenu }),
    ...(onEdgeContextMenu === undefined ? {} : { onEdgeContextMenu }),
    ...(onNodeDoubleClick === undefined ? {} : { onNodeDoubleClick }),
    ...(onDragOver === undefined ? {} : { onDragOver }),
    ...(onDrop === undefined ? {} : { onDrop }),
  };
}

export function FlowCanvas({
  nodes,
  edges,
  style,
  connectionDirection = "TB",
  readOnly = false,
  showMiniMap = true,
  showControls = true,
  showBackground = true,
  emptyContent,
  flowRef,
  contextMenu,
  nodeMenuItems,
  edgeMenuItems,
  onMenuClick,
  ...callbacks
}: FlowCanvasProps) {
  // React Flow uses the canvas ID to scope its grid pattern and edge markers.
  const canvasId = useId();
  const routedEdges = useMemo(
    () => routeCanvasEdges(nodes, edges, connectionDirection),
    [connectionDirection, edges, nodes],
  );

  return (
    <div style={{ flex: 1, position: "relative", minHeight: 0 }} ref={flowRef}>
      <ReactFlow
        id={canvasId}
        nodes={nodes}
        edges={routedEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={DEFAULT_FLOW_EDGE}
        connectionLineType={ConnectionLineType.Step}
        className="runnelo-flow-canvas"
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        elementsSelectable={!readOnly}
        nodesFocusable={!readOnly}
        {...canvasCallbacks(callbacks)}
        {...(readOnly ? {} : canvasEditingCallbacks(callbacks))}
        fitView
        fitViewOptions={{ maxZoom: 1, minZoom: 0.5 }}
        style={{ backgroundColor: "var(--ant-color-bg-container)", ...style }}
      >
        {showBackground && <Background gap={16} size={1} />}
        {showControls && <Controls showInteractive={!readOnly} />}
        {showMiniMap && <MiniMap nodeStrokeWidth={3} />}
      </ReactFlow>
      <CanvasEmptyState>{emptyContent}</CanvasEmptyState>
      {!readOnly && (
        <CanvasContextMenu
          contextMenu={contextMenu}
          nodeMenuItems={nodeMenuItems}
          edgeMenuItems={edgeMenuItems}
          onMenuClick={onMenuClick}
        />
      )}
    </div>
  );
}
