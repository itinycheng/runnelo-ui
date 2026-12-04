import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type React from "react";
import type { MenuProps } from "antd";
import type { MessageInstance } from "antd/es/message/interface";
import {
  type Node,
  type Edge,
  type ReactFlowInstance,
  type NodeMouseHandler,
  type EdgeMouseHandler,
  MarkerType,
} from "@xyflow/react";
import type { TFunction } from "i18next";
import { EDGE_STATUS_COLORS, getEdgeStyle, type EdgeStatus } from "@/components/FlowCanvas/constants";
import { useJobStore } from "@/stores/jobStore";
import { getFlowGraph } from "@/api/jobFlow";
import { serializeFlow, deserializeFlow, graphFingerprint } from "./dagSerialize";

interface UseFlowPersistenceOpts {
  workflowId: string;
  nodes: Node[];
  edges: Edge[];
  setNodes: Dispatch<SetStateAction<Node[]>>;
  setEdges: Dispatch<SetStateAction<Edge[]>>;
  messageApi: MessageInstance;
  t: TFunction;
}

function markSavedPlacements(nodes: Node[], savedIds: string[]): Node[] {
  const saved = new Set(savedIds);
  return nodes.map((node) =>
    node.data.pendingPlacement && saved.has(node.id)
      ? { ...node, data: { ...node.data, pendingPlacement: false } }
      : node,
  );
}

/** Load a persisted FlowGraph onto the canvas on mount, and serialize+save it on demand. */
export function useFlowPersistence({
  workflowId,
  nodes,
  edges,
  setNodes,
  setEdges,
  messageApi,
  t,
}: UseFlowPersistenceOpts) {
  const saveFlowGraph = useJobStore((s) => s.saveFlowGraph);
  const [loaded, setLoaded] = useState<{ id: string; fingerprint?: string }>();
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const baseline = useRef<string>(undefined);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!workflowId) return;
    let alive = true;
    void getFlowGraph(workflowId).then(
      (graph) => {
        if (!alive) return;
        const restored = deserializeFlow(graph);
        const fingerprint = graphFingerprint(serializeFlow(restored.nodes, restored.edges));
        baseline.current = fingerprint;
        setNodes(restored.nodes);
        setEdges(restored.edges);
        setLoaded({ id: workflowId, fingerprint });
      },
      () => {
        if (alive) setLoaded({ id: workflowId });
      },
    );
    return () => {
      alive = false;
    };
  }, [workflowId, setNodes, setEdges, attempt]);

  const canSave = Boolean(workflowId && loaded?.id === workflowId && loaded.fingerprint);
  const handleSave = async () => {
    if (!canSave || inFlight.current) return;
    const flow = serializeFlow(nodes, edges);
    const fingerprint = graphFingerprint(flow);
    if (fingerprint === baseline.current) {
      void messageApi.info(t("taskForm.noChanges"));
      return;
    }
    const pending = flow.nodes.find((node) => node.jobId == null);
    if (pending) {
      void messageApi.warning(t("dag.saveTaskBeforeCanvas", { name: pending.label }));
      return;
    }
    inFlight.current = true;
    setSaving(true);
    try {
      await saveFlowGraph(workflowId, flow);
      baseline.current = fingerprint;
      setNodes((current) =>
        markSavedPlacements(
          current,
          flow.nodes.map((node) => node.id),
        ),
      );
      void messageApi.success(t("dag.flowSaved"));
    } catch {
      // The request layer displays the failure. Keep the draft for retry.
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return {
    handleSave,
    saving,
    canSave,
    isLoading: Boolean(workflowId && loaded?.id !== workflowId),
    loadFailed: loaded?.id === workflowId && !loaded.fingerprint,
    retry: () => {
      setLoaded(undefined);
      setAttempt((count) => count + 1);
    },
  };
}

type ContextMenuState = { type: "node" | "edge"; id: string; x: number; y: number } | null;

interface UseContextMenuOpts {
  flowRef: React.RefObject<HTMLDivElement | null>;
  setNodes: Dispatch<SetStateAction<Node[]>>;
  setEdges: Dispatch<SetStateAction<Edge[]>>;
  messageApi: MessageInstance;
  t: TFunction;
  onOpenNodeEdit: (nodeId: string) => void;
}

const NODE_MENU_KEYS = ["edit", "delete"] as const;

function applyEdgeStatus(setEdges: Dispatch<SetStateAction<Edge[]>>, edgeId: string, status: EdgeStatus) {
  setEdges((eds) =>
    eds.map((e) =>
      e.id === edgeId
        ? {
            ...e,
            style: getEdgeStyle(status),
            animated: status === "default",
            markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_STATUS_COLORS[status] },
            data: { ...e.data, status, expectedStatus: undefined },
          }
        : e,
    ),
  );
}

export function useContextMenu({ flowRef, setNodes, setEdges, messageApi, t, onOpenNodeEdit }: UseContextMenuOpts) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const openMenu = useCallback(
    (type: "node" | "edge", id: string, event: React.MouseEvent) => {
      event.preventDefault();
      const bounds = flowRef.current?.getBoundingClientRect();
      setContextMenu({ type, id, x: event.clientX - (bounds?.left ?? 0), y: event.clientY - (bounds?.top ?? 0) });
    },
    [flowRef],
  );

  const onNodeContextMenu: NodeMouseHandler = useCallback(
    (event, node) => openMenu("node", node.id, event),
    [openMenu],
  );
  const onEdgeContextMenu: EdgeMouseHandler = useCallback(
    (event, edge) => openMenu("edge", edge.id, event),
    [openMenu],
  );

  const nodeMenuItems: MenuProps["items"] =
    contextMenu?.type === "node"
      ? [
          { key: "edit", label: t("dag.editNode") },
          { type: "divider" },
          { key: "delete", label: t("dag.deleteNode"), danger: true },
        ]
      : [];
  const edgeMenuItems: MenuProps["items"] =
    contextMenu?.type === "edge"
      ? [
          { key: "success", label: t("dag.setSuccess") },
          { key: "failure", label: t("dag.setFailure") },
          { key: "reset", label: t("dag.resetStatus") },
          { type: "divider" },
          { key: "delete", label: t("dag.deleteEdge"), danger: true },
        ]
      : [];

  const handleMenuClick = useCallback(
    (key: string) => {
      if (!contextMenu) return;
      const { type, id } = contextMenu;
      closeContextMenu();
      if (type === "node") {
        if (key === NODE_MENU_KEYS[0]) onOpenNodeEdit(id);
        else if (key === NODE_MENU_KEYS[1]) {
          setNodes((nds) => nds.filter((n) => n.id !== id));
          setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
          void messageApi.success(t("dag.nodeDeleted"));
        }
        return;
      }
      if (key === "delete") {
        setEdges((eds) => eds.filter((e) => e.id !== id));
        void messageApi.success(t("dag.edgeDeleted"));
        return;
      }
      const status: EdgeStatus = key === "reset" ? "default" : (key as EdgeStatus);
      applyEdgeStatus(setEdges, id, status);
    },
    [contextMenu, closeContextMenu, onOpenNodeEdit, setNodes, setEdges, messageApi, t],
  );

  return {
    contextMenu,
    closeContextMenu,
    onNodeContextMenu,
    onEdgeContextMenu,
    nodeMenuItems,
    edgeMenuItems,
    handleMenuClick,
  };
}

interface UseDragAndDropOpts {
  reactFlowInstance: ReactFlowInstance | null;
  setNodes: Dispatch<SetStateAction<Node[]>>;
}

export function useDragAndDrop({ reactFlowInstance, setNodes }: UseDragAndDropOpts) {
  const nextVertexId = useRef(1);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const taskType = event.dataTransfer.getData("application/reactflow-type");
      const taskLabel = event.dataTransfer.getData("application/reactflow-label");
      if (!taskType || !taskLabel || !reactFlowInstance) return;
      const used = new Set(reactFlowInstance.getNodes().map((node) => node.id));
      let id = nextVertexId.current;
      while (used.has(String(id))) id++;
      nextVertexId.current = id + 1;
      const position = reactFlowInstance.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const newNode: Node = {
        id: String(id),
        type: "taskNode",
        data: { label: `${taskLabel} ${id}`, nodeType: "task", taskType, description: "", pendingPlacement: true },
        position,
      };
      setNodes((current) => [...current, newNode]);
    },
    [reactFlowInstance, setNodes],
  );

  return { onDragOver, onDrop };
}
