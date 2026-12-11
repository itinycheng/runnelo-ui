import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { getDeletedDefinitions, restoreTreeNode } from "@/api/job";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import TrashPanel from "./TrashPanel";

vi.mock("@/api/job", () => ({ getDeletedDefinitions: vi.fn(), restoreTreeNode: vi.fn() }));

describe("TrashPanel", () => {
  it("shows soft-deleted tasks and restores one", async () => {
    const node = {
      id: "job:19",
      refId: 19,
      name: "Daily labels",
      kind: "task" as const,
      pid: "g",
      lifecycleStatus: "DELETE" as const,
    };
    vi.mocked(getDeletedDefinitions).mockResolvedValueOnce([node]).mockResolvedValue([]);
    vi.mocked(restoreTreeNode).mockResolvedValue(undefined);
    useWorkspaceStore.setState({ currentId: 1 });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <TrashPanel />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Daily labels")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Restore" }));
    await waitFor(() => {
      expect(restoreTreeNode).toHaveBeenCalledWith("job:19");
    });
    await waitFor(() => expect(screen.queryByText("Daily labels")).not.toBeInTheDocument());
  });

  it("does not report an empty trash when loading fails", async () => {
    vi.mocked(getDeletedDefinitions).mockRejectedValue(new Error("load failed"));
    useWorkspaceStore.setState({ currentId: 1 });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <TrashPanel />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Could not load trash")).toBeInTheDocument();
    expect(screen.queryByText("Trash is empty")).not.toBeInTheDocument();
  });
});
