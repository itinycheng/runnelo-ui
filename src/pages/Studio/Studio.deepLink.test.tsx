import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getJobInfo } from "@/api/job";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import StudioPage from "./index";

vi.mock("@/api/job", () => ({ getJobInfo: vi.fn() }));
vi.mock("@/pages/Studio/Sider", () => ({ default: () => <div>Explorer</div> }));
vi.mock("@/pages/Studio/JobTabWrapper", () => ({ default: () => <div>Definition editor</div> }));

const taskPath = "/studio?definition=job%3A123&workspace=2";

function LocationProbe() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="studio-url">{`${location.pathname}${location.search}`}</output>
      <button type="button" onClick={() => void navigate(taskPath)}>
        Open task link
      </button>
    </>
  );
}

function renderStudio(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <StudioPage />
      <LocationProbe />
    </MemoryRouter>,
  );
}

describe("Studio deep links", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useWorkspaceStore.setState({
      loaded: true,
      loading: false,
      currentId: 2,
      workspaces: [{ id: 2, name: "Workspace", status: "ENABLE", createdAt: "2026-01-01T00:00:00Z" }],
    });
    useJobStore.setState({ openTabs: [], activeTabKey: null, selectedNode: null, treeData: [] });
  });

  it("opens the requested task tab on load and when its link is revisited after closing", async () => {
    vi.mocked(getJobInfo).mockResolvedValue({
      id: 123,
      name: "Daily labels",
      type: "SHELL",
      execMode: "BATCH",
      routeUrl: [1],
    });
    renderStudio(taskPath);

    await waitFor(() => {
      expect(useJobStore.getState().activeTabKey).toBe("job:123");
    });
    expect(useJobStore.getState().selectedNode?.name).toBe("Daily labels");
    expect(getJobInfo).toHaveBeenCalledWith(123);
    act(() => {
      useJobStore.getState().closeTab("job:123");
    });
    await waitFor(() => expect(screen.getByTestId("studio-url")).toHaveTextContent(/^\/studio$/));
    fireEvent.click(screen.getByRole("button", { name: "Open task link" }));
    await waitFor(() => {
      expect(useJobStore.getState().activeTabKey).toBe("job:123");
    });
    expect(getJobInfo).toHaveBeenCalledTimes(2);
  });

  it("does not fetch a task from an unavailable workspace", async () => {
    renderStudio("/studio?definition=job%3A123&workspace=3");

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(useJobStore.getState().openTabs).toHaveLength(0);
    expect(getJobInfo).not.toHaveBeenCalled();
  });

  it("updates the URL when switching editors without inserting a deep-link loading indicator", async () => {
    const task = { id: "job:123", refId: 123, name: "Daily labels", kind: "task", pid: "" } as const;
    const workflow = { id: "flow:456", refId: 456, name: "Reporting workflow", kind: "workflow", pid: "" } as const;
    useJobStore.setState({
      openTabs: [{ key: task.id, node: task }],
      activeTabKey: task.id,
      selectedNode: task,
    });

    const { container } = renderStudio(taskPath);
    const loadingIndicator = '[aria-busy="true"]';
    await waitFor(() => {
      expect(container.querySelector(loadingIndicator)).toBeNull();
    });

    const mutations: MutationRecord[] = [];
    const observer = new MutationObserver((records) => mutations.push(...records));
    observer.observe(container, { childList: true, subtree: true });
    try {
      await act(() => useJobStore.getState().selectNode(workflow));
      await waitFor(() =>
        expect(screen.getByTestId("studio-url")).toHaveTextContent("/studio?definition=flow%3A456&workspace=2"),
      );
      fireEvent.click(screen.getByText(task.name));
      await waitFor(() => expect(screen.getByTestId("studio-url")).toHaveTextContent(taskPath));

      const addedLoadingIndicator = [...mutations, ...observer.takeRecords()]
        .flatMap((record) => Array.from(record.addedNodes))
        .some(
          (node) =>
            node instanceof Element &&
            (node.matches(loadingIndicator) || node.querySelector(loadingIndicator) !== null),
        );
      expect(addedLoadingIndicator).toBe(false);
      expect(getJobInfo).not.toHaveBeenCalled();
    } finally {
      observer.disconnect();
    }
  });
});
