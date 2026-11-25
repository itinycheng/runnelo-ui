import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getJobInfo } from "@/api/job";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import StudioPage from "./index";

vi.mock("@/api/job", () => ({ getJobInfo: vi.fn() }));
vi.mock("@/pages/Studio/Sider", () => ({ default: () => <div>Explorer</div> }));
vi.mock("@/pages/Studio/JobTabWrapper", () => ({ default: () => <div>Definition editor</div> }));

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="studio-url">{`${location.pathname}${location.search}`}</output>;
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

  it("opens the requested task tab after a fresh page load", async () => {
    vi.mocked(getJobInfo).mockResolvedValue({
      id: 123,
      name: "Daily labels",
      type: "SHELL",
      execMode: "BATCH",
      routeUrl: [1],
    });
    render(
      <MemoryRouter initialEntries={["/studio?definition=job%3A123&workspace=2"]}>
        <StudioPage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(useJobStore.getState().activeTabKey).toBe("job:123"));
    expect(useJobStore.getState().selectedNode?.name).toBe("Daily labels");
    expect(getJobInfo).toHaveBeenCalledWith(123);
  });

  it("does not fetch a task from an unavailable workspace", async () => {
    render(
      <MemoryRouter initialEntries={["/studio?definition=job%3A123&workspace=3"]}>
        <StudioPage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(useJobStore.getState().openTabs).toHaveLength(0));
    expect(getJobInfo).not.toHaveBeenCalled();
  });

  it("keeps the URL pointed at the active task when tabs change", async () => {
    vi.mocked(getJobInfo).mockResolvedValue({
      id: 123,
      name: "Daily labels",
      type: "SHELL",
      execMode: "BATCH",
      routeUrl: [1],
    });
    render(
      <MemoryRouter initialEntries={["/studio?definition=job%3A123&workspace=2"]}>
        <StudioPage />
        <LocationProbe />
      </MemoryRouter>,
    );
    await waitFor(() => expect(useJobStore.getState().activeTabKey).toBe("job:123"));

    await act(async () => {
      await useJobStore
        .getState()
        .selectNode({ id: "job:456", refId: 456, name: "Second task", kind: "task", pid: "" });
    });

    await waitFor(() =>
      expect(screen.getByTestId("studio-url")).toHaveTextContent("/studio?definition=job%3A456&workspace=2"),
    );
  });
});
