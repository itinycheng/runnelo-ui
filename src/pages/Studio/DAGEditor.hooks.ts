import {
  type Edge,
  type EdgeMouseHandler,
  type Node,
  type NodeMouseHandler,
  type ReactFlowInstance,
  type XYPosition,
} from "@xyflow/react";
import type { MenuProps } from "antd";
import type { MessageInstance } from "antd/es/message/interface";
import type { TFunction } from "i18next";
import type React from "react";
import { type Dispatch, type SetStateAction, useCallback, useEffect, useRef, useState } from "react";

import { getWorkflowCanvas } from "@/api/jobFlow";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import type { EdgeStatus } from "@/components/FlowCanvas/constants";
import { useAuthPermissions } from "@/stores/authStore";
import { useJobStore } from "@/stores/jobStore";
import type { JobFlow, JobInfo } from "@/types/entities";
import type { FlowNode } from "@/types/flow";
import { hasPermission } from "@/utils/permission";

import { deserializeFlow, findNodeWithoutSavedJob, graphFingerprint, serializeFlow } from "./dagSerialize";
import { useTrackTabChange } from "./studioTabChanges";

interface UseFlowPersistenceOpts {
  workflowId: string;
  workspaceId: number | null;
  nodes: Node[];
  edges: Edge[];
  setNodes: Dispatch<SetStateAction<Node[]>>;
  setEdges: Dispatch<SetStateAction<Edge[]>>;
  messageApi: MessageInstance;
  t: TFunction;
  nodesForSave: () => Node[];
}

function markSavedPlacements(nodes: Node[], savedNodes: FlowNode[]): Node[] {
  const saved = new Set(savedNodes.map((node) => node.id));
  return nodes.map((node) =>
    node.data["pendingPlacement"] === true && saved.has(node.id)
      ? { ...node, data: { ...node.data, pendingPlacement: false } }
      : node,
  );
}

function loadWorkflowCanvas(workspaceId: number | null, workflowId: string) {
  return queryClient.query({
    queryKey: queryKeys.definitions.flowCanvas(workspaceId, workflowId),
    queryFn: () => getWorkflowCanvas(workflowId),
    // Share pending loads while fetching fresh data when the canvas is reopened.
    staleTime: 0,
  });
}

/** Load a persisted FlowGraph onto the canvas on mount, and serialize+save it on demand. */
export function useFlowPersistence(options: UseFlowPersistenceOpts) {
  const { workflowId, workspaceId, nodes, edges, setNodes, setEdges, messageApi, t, nodesForSave } = options;
  const saveFlowGraph = useJobStore((s) => s.saveFlowGraph);
  const [loaded, setLoaded] = useState<{
    id: string;
    type?: JobFlow["type"];
    folderPath?: string[];
    fingerprint?: string;
  }>();
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!workflowId) return;
    let alive = true;
    void loadWorkflowCanvas(workspaceId, workflowId).then(
      ({ type, graph, folderPath }) => {
        if (!alive) return;
        const restored = deserializeFlow(graph);
        const fingerprint = graphFingerprint(serializeFlow(restored.nodes, restored.edges));
        setNodes(restored.nodes);
        setEdges(restored.edges);
        setLoaded({ id: workflowId, type, folderPath, fingerprint });
      },
      () => {
        if (alive) setLoaded({ id: workflowId });
      },
    );
    return () => {
      alive = false;
    };
  }, [workflowId, workspaceId, setNodes, setEdges, attempt]);

  const canvas = loaded?.id === workflowId ? loaded : undefined;
  const canSave = canvas?.fingerprint != null;
  const dirty = canSave && graphFingerprint(serializeFlow(nodes, edges)) !== canvas.fingerprint;
  const canEdit = hasPermission(useAuthPermissions(), "TASK_EDIT");
  const handleSave = async () => {
    if (!canSave || inFlight.current) return false;
    const flow = serializeFlow(nodesForSave(), edges);
    const fingerprint = graphFingerprint(flow);
    if (fingerprint === canvas.fingerprint) {
      void messageApi.info(t("taskForm.noChanges"));
      return true;
    }
    const pending = findNodeWithoutSavedJob(flow.nodes);
    if (pending) {
      void messageApi.warning(t("dag.saveTaskBeforeCanvas", { name: pending.label }));
      return false;
    }
    inFlight.current = true;
    setSaving(true);
    try {
      await saveFlowGraph(workflowId, flow);
      setLoaded((current) => (current?.id === workflowId ? { ...current, fingerprint } : current));
      setNodes((current) => markSavedPlacements(current, flow.nodes));
      void messageApi.success(t("dag.flowSaved"));
      return true;
    } catch {
      // The request layer displays the failure. Keep the draft for retry.
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };
  useTrackTabChange("canvas", { kind: "canvas", dirty, busy: saving, canSave: canSave && canEdit, save: handleSave });

  return {
    handleSave,
    folderPath: canvas?.folderPath ?? [],
    saving,
    canSave,
    dirty,
    isDag: canvas?.type === "JOB_FLOW",
    isLoading: Boolean(workflowId && !canvas),
    loadFailed: Boolean(canvas && !canSave),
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
            data: { ...e.data, status, expectedStatus: undefined },
          }
        : e,
    ),
  );
}

export function useContextMenu({ flowRef, setNodes, setEdges, messageApi, t, onOpenNodeEdit }: UseContextMenuOpts) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const openMenu = useCallback(
    (type: "node" | "edge", id: string, event: React.MouseEvent) => {
      event.preventDefault();
      const bounds = flowRef.current?.getBoundingClientRect();
      setContextMenu({ type, id, x: event.clientX - (bounds?.left ?? 0), y: event.clientY - (bounds?.top ?? 0) });
    },
    [flowRef],
  );

  const onNodeContextMenu: NodeMouseHandler = useCallback(
    (event, node) => {
      openMenu("node", node.id, event);
    },
    [openMenu],
  );
  const onEdgeContextMenu: EdgeMouseHandler = useCallback(
    (event, edge) => {
      openMenu("edge", edge.id, event);
    },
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
      const status: EdgeStatus = key === "reset" ? "success" : (key as EdgeStatus);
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

interface UseNodePlacementOpts {
  reactFlowInstance: ReactFlowInstance | null;
  setNodes: Dispatch<SetStateAction<Node[]>>;
  flowRef: React.RefObject<HTMLDivElement | null>;
}

function taskDefinitionData(job: JobInfo, fallbackPrecondition?: unknown): Node["data"] {
  return {
    jobId: job.id,
    label: job.name,
    taskType: job.type,
    description: job.description,
    config: job.config,
    subject: job.subject,
    precondition: job.config?.type === "CONDITION" ? job.config.condition : fallbackPrecondition,
  };
}

export function withTaskDefinition(node: Node, job: JobInfo): Node {
  return { ...node, data: { ...node.data, ...taskDefinitionData(job, node.data["precondition"]) } };
}

export function useNodePlacement({ reactFlowInstance, setNodes, flowRef }: UseNodePlacementOpts) {
  const nextVertexId = useRef(1);

  const placeNode = (screenPosition: XYPosition, data: (id: string) => Node["data"], jobId?: number) => {
    if (!reactFlowInstance) return;
    const used = new Set(reactFlowInstance.getNodes().map((node) => node.id));
    let id = nextVertexId.current;
    while (used.has(String(id))) id++;
    nextVertexId.current = id + 1;

    const nodeId = String(id);
    const node: Node = {
      id: nodeId,
      type: "taskNode",
      position: reactFlowInstance.screenToFlowPosition(screenPosition),
      data: { ...data(nodeId), jobId, nodeType: "task", pendingPlacement: true },
    };
    setNodes((current) => {
      if (jobId == null) return [...current, node];
      if (current.some((item) => item.data["jobId"] === jobId)) return current;
      // Start in the current viewport and offset vertically if that spot is occupied.
      const position = { ...node.position };
      while (current.some((item) => overlaps(item, position))) position.y += 68;
      return [...current, { ...node, position }];
    });
  };

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const taskType = event.dataTransfer.getData("application/reactflow-type");
    const taskLabel = event.dataTransfer.getData("application/reactflow-label");
    if (!taskType || !taskLabel) return;
    placeNode({ x: event.clientX, y: event.clientY }, (id) => ({ label: `${taskLabel} ${id}`, taskType }));
  };

  const addExistingTask = (job: JobInfo) => {
    const bounds = flowRef.current?.getBoundingClientRect();
    if (!bounds || job.id == null) return;
    const position = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
    placeNode(position, () => taskDefinitionData(job), job.id);
  };

  return { onDragOver, onDrop, addExistingTask };
}

function overlaps(node: Node, position: XYPosition) {
  const { x, y } = node.position;
  const width = node.measured?.width ?? 200;
  const height = node.measured?.height ?? 36;
  return position.x > x - 200 && position.x < x + width + 16 && position.y > y - 36 && position.y < y + height + 16;
}
