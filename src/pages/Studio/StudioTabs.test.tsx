import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type ChangeEvent, useEffect, useState } from "react";
import { expect, it, vi } from "vitest";

import { useJobStore } from "@/stores/jobStore";
import { requireDefined } from "@/test/requireDefined";
import type { JobTreeNode } from "@/types/job";

import { type TabChange, useTrackTabChange } from "./studioTabChanges";
import { StudioTabs } from "./StudioTabs";

const { editorCleanup, saveTask, saveCanvas, saveSettings } = vi.hoisted(() => ({
  editorCleanup: vi.fn(),
  saveTask: vi.fn<() => Promise<boolean>>(),
  saveCanvas: vi.fn<() => Promise<boolean>>(),
  saveSettings: vi.fn<() => Promise<boolean>>(),
}));

function useDraftInput(id: string, change: Pick<TabChange, "kind" | "label" | "save">, initialValue = "") {
  const [value, setValue] = useState(initialValue);
  useTrackTabChange(id, {
    ...change,
    dirty: value !== initialValue,
    busy: false,
    canSave: true,
    save: async () => {
      if (!(await change.save())) return false;
      setValue(initialValue);
      return true;
    },
  });
  return {
    value,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setValue(event.target.value);
    },
  };
}

vi.mock("./JobTabWrapper", () => ({
  default: function DefinitionEditor({ node }: { node: JobTreeNode }) {
    const task = useDraftInput("task", { kind: "task", label: node.name, save: saveTask }, node.name);
    const canvas = useDraftInput("canvas", { kind: "canvas", save: saveCanvas });
    const alerts = useDraftInput("settings:alerts", { kind: "settings", label: "Alerts", save: saveSettings });
    useEffect(
      () => () => {
        editorCleanup(node.id);
      },
      [node.id],
    );
    return (
      <>
        <input aria-label="Task editor" {...task} />
        {node.kind === "workflow" && <input aria-label="Canvas editor" {...canvas} />}
        <input aria-label="Alert editor" {...alerts} />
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
  expect(saveTask.mock.invocationCallOrder[0]).toBeLessThan(requireDefined(saveCanvas.mock.invocationCallOrder[0]));
  expect(saveSettings).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Save and Close" }));
  await waitFor(() => {
    expect(useJobStore.getState().openTabs).toHaveLength(0);
  });
  expect(saveTask).toHaveBeenCalledTimes(1);
  expect(saveCanvas).toHaveBeenCalledTimes(2);
  expect(saveSettings).toHaveBeenCalledTimes(1);
});

it("reorders tabs without restarting editors and closes using the new order", async () => {
  const nodes = ["job:1", "job:2", "job:3"].map((id) => ({ id, name: id, kind: "task" as const, pid: "" }));
  useJobStore.setState({
    openTabs: nodes.map((node) => ({ key: node.id, node })),
    activeTabKey: requireDefined(nodes[0]).id,
    selectedNode: requireDefined(nodes[0]),
  });
  const { container } = render(<ConnectedTabs />, { reactStrictMode: true });
  const tabs = () => Array.from(container.querySelectorAll('[role="tab"]'));
  const [activeTab, middleTab, lastTab] = tabs();
  const panel = requireDefined(
    document.getElementById(requireDefined(requireDefined(activeTab).getAttribute("aria-controls"))),
  );
  expect(panel).toHaveAttribute("aria-labelledby", requireDefined(activeTab).id);
  const draft = requireDefined(panel.querySelector("input"));
  fireEvent.change(draft, { target: { value: "Unsaved draft" } });
  editorCleanup.mockClear();
  const [source, , target] = tabs().map((tab, index) => {
    const card = requireDefined(tab.parentElement);
    vi.spyOn(card, "getBoundingClientRect").mockReturnValue(new DOMRect(index * 100, 0, 100, 30));
    return card;
  });

  fireEvent.mouseDown(requireDefined(source), { button: 0, clientX: 50, clientY: 15 });
  fireEvent.mouseMove(document, { clientX: 60, clientY: 15 });
  await waitFor(() => {
    expect(requireDefined(source).style.transform).toBeTruthy();
  });
  fireEvent.mouseMove(document, { clientX: 250, clientY: 15 });
  await waitFor(() => {
    expect(requireDefined(target).style.transform).toBeTruthy();
  });
  fireEvent.mouseUp(document, { clientX: 250, clientY: 15 });

  expect(tabs().map((tab) => tab.id)).toEqual([
    requireDefined(middleTab).id,
    requireDefined(lastTab).id,
    requireDefined(activeTab).id,
  ]);
  expect(activeTab).toHaveAttribute("aria-selected", "true");
  expect(editorCleanup).not.toHaveBeenCalled();
  expect(panel.querySelector("input")).toBe(draft);
  expect(draft).toHaveValue("Unsaved draft");
  act(() => {
    useJobStore.getState().closeTab(requireDefined(nodes[0]).id);
  });
  expect(editorCleanup).toHaveBeenCalledWith(requireDefined(nodes[0]).id);
  expect(panel).not.toBeInTheDocument();
  expect(tabs().map((tab) => tab.id)).toEqual([requireDefined(middleTab).id, requireDefined(lastTab).id]);
  expect(lastTab).toHaveAttribute("aria-selected", "true");
});
