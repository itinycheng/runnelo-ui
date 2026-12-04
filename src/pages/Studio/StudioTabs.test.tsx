import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { expect, it, vi } from "vitest";
import { useJobStore } from "@/stores/jobStore";
import type { JobTreeNode } from "@/types/job";
import { StudioTabs } from "./StudioTabs";
import { useTrackTabChange } from "./studioTabChanges";

const { editorCleanup, saveTask, saveCanvas, saveSettings } = vi.hoisted(() => ({
  editorCleanup: vi.fn(),
  saveTask: vi.fn<() => Promise<boolean>>(),
  saveCanvas: vi.fn<() => Promise<boolean>>(),
  saveSettings: vi.fn<() => Promise<boolean>>(),
}));

vi.mock("./JobTabWrapper", () => ({
  default: function DefinitionEditor({ node }: { node: JobTreeNode }) {
    const [taskText, setTaskText] = useState(node.name);
    const [canvasText, setCanvasText] = useState("");
    const [settingsText, setSettingsText] = useState("");
    useEffect(() => () => editorCleanup(node.id), [node.id]);
    useTrackTabChange("task", {
      kind: "task",
      label: node.name,
      dirty: taskText !== node.name,
      busy: false,
      canSave: true,
      save: async () => {
        if (!(await saveTask())) return false;
        setTaskText(node.name);
        return true;
      },
    });
    useTrackTabChange("canvas", {
      kind: "canvas",
      dirty: canvasText !== "",
      busy: false,
      canSave: true,
      save: async () => {
        if (!(await saveCanvas())) return false;
        setCanvasText("");
        return true;
      },
    });
    useTrackTabChange("settings:alerts", {
      kind: "settings",
      label: "Alerts",
      dirty: settingsText !== "",
      busy: false,
      canSave: true,
      save: async () => {
        if (!(await saveSettings())) return false;
        setSettingsText("");
        return true;
      },
    });
    return (
      <>
        <input aria-label="Task editor" value={taskText} onChange={(event) => setTaskText(event.target.value)} />
        {node.kind === "workflow" && (
          <input
            aria-label="Canvas editor"
            value={canvasText}
            onChange={(event) => setCanvasText(event.target.value)}
          />
        )}
        <input
          aria-label="Alert editor"
          value={settingsText}
          onChange={(event) => setSettingsText(event.target.value)}
        />
      </>
    );
  },
}));

function ConnectedTabs() {
  const { openTabs, activeTabKey } = useJobStore();
  return <StudioTabs openTabs={openTabs} activeTabKey={activeTabKey} />;
}

it("lists dirty scopes and retries a failed canvas save without resaving the task", async () => {
  const node = { id: "flow-1", name: "Workflow", kind: "workflow", pid: "" } as const;
  useJobStore.setState({ openTabs: [{ key: node.id, node }], activeTabKey: node.id });
  saveTask.mockResolvedValueOnce(true);
  saveCanvas.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  saveSettings.mockResolvedValueOnce(true);
  render(<ConnectedTabs />);

  fireEvent.change(screen.getByRole("textbox", { name: "Task editor" }), { target: { value: "Edited task" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Canvas editor" }), { target: { value: "Moved node" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Alert editor" }), { target: { value: "Edited alert" } });
  expect(screen.getByRole("img", { name: "Unsaved" })).toBeInTheDocument();
  const requestClose = () => fireEvent.click(screen.getByRole("button", { name: "Close Workflow" }));
  requestClose();
  let dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Task changes · Workflow")).toBeInTheDocument();
  expect(within(dialog).getByText("Canvas changes")).toBeInTheDocument();
  expect(within(dialog).getByText("Alerts")).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.getByRole("textbox", { name: "Task editor" })).toHaveValue("Edited task");

  requestClose();
  dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Save and Close" }));
  await within(dialog).findByRole("alert");
  expect(within(dialog).queryByText("Task changes · Workflow")).toBeNull();
  expect(screen.getByRole("textbox", { name: "Canvas editor", hidden: true })).toHaveValue("Moved node");
  expect(saveTask.mock.invocationCallOrder[0]).toBeLessThan(saveCanvas.mock.invocationCallOrder[0]);
  expect(saveSettings).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Save and Close" }));
  await waitFor(() => expect(useJobStore.getState().openTabs).toHaveLength(0));
  expect(saveTask).toHaveBeenCalledTimes(1);
  expect(saveCanvas).toHaveBeenCalledTimes(2);
  expect(saveSettings).toHaveBeenCalledTimes(1);
});

it("reorders tabs without restarting editors and closes using the new order", async () => {
  const nodes = ["job:1", "job:2", "job:3"].map((id) => ({ id, name: id, kind: "task" as const, pid: "" }));
  useJobStore.setState({
    openTabs: nodes.map((node) => ({ key: node.id, node })),
    activeTabKey: nodes[0].id,
    selectedNode: nodes[0],
  });
  const { container } = render(<ConnectedTabs />, { reactStrictMode: true });
  const tabs = () => Array.from(container.querySelectorAll('[role="tab"]'));
  const [activeTab, middleTab, lastTab] = tabs();
  const panel = document.getElementById(activeTab.getAttribute("aria-controls")!)!;
  expect(panel).toHaveAttribute("aria-labelledby", activeTab.id);
  const draft = panel.querySelector("input")!;
  fireEvent.change(draft, { target: { value: "Unsaved draft" } });
  editorCleanup.mockClear();
  const [source, , target] = tabs().map((tab, index) => {
    const card = tab.parentElement!;
    vi.spyOn(card, "getBoundingClientRect").mockReturnValue(new DOMRect(index * 100, 0, 100, 30));
    return card;
  });

  fireEvent.mouseDown(source, { button: 0, clientX: 50, clientY: 15 });
  fireEvent.mouseMove(document, { clientX: 60, clientY: 15 });
  await waitFor(() => expect(source.style.transform).toBeTruthy());
  fireEvent.mouseMove(document, { clientX: 250, clientY: 15 });
  await waitFor(() => expect(target.style.transform).toBeTruthy());
  fireEvent.mouseUp(document, { clientX: 250, clientY: 15 });

  expect(tabs().map((tab) => tab.id)).toEqual([middleTab.id, lastTab.id, activeTab.id]);
  expect(activeTab).toHaveAttribute("aria-selected", "true");
  expect(editorCleanup).not.toHaveBeenCalled();
  expect(panel.querySelector("input")).toBe(draft);
  expect(draft).toHaveValue("Unsaved draft");
  act(() => useJobStore.getState().closeTab(nodes[0].id));
  expect(editorCleanup).toHaveBeenCalledWith(nodes[0].id);
  expect(panel).not.toBeInTheDocument();
  expect(tabs().map((tab) => tab.id)).toEqual([middleTab.id, lastTab.id]);
  expect(lastTab).toHaveAttribute("aria-selected", "true");
});
