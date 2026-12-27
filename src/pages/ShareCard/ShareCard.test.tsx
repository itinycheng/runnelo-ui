import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { getJobFlow } from "@/api/jobFlow";
import { getFlowRuns } from "@/api/run";
import type * as shareCardApi from "@/api/shareCard";
import { getShareCardPreview } from "@/api/shareCard";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { ShareCardSummary } from "@/types/shareCard";

import ShareCardPage from "./index";

vi.mock("@/api/jobFlow", () => ({ getJobFlow: vi.fn() }));
vi.mock("@/api/run", () => ({ getFlowRuns: vi.fn(), getTaskRuns: vi.fn() }));
vi.mock("@/api/shareCard", async (importOriginal) => ({
  ...(await importOriginal<typeof shareCardApi>()),
  getShareCardPreview: vi.fn(),
}));

const summary: ShareCardSummary = {
  kind: "task",
  refId: 19,
  workspaceId: 2,
  workspaceName: "Analytics",
  workspaceIsDefault: false,
  timeZone: "Asia/Shanghai",
  name: "Daily labels",
  creatorName: "Alice",
  scheduleStatus: "SCHEDULING",
  nextRunAt: "2026-11-25T09:00:00Z",
  lastRun: {
    status: "SUCCESS",
    startedAt: "2026-11-24T09:00:00Z",
    endedAt: "2026-11-24T09:02:27Z",
    durationSeconds: 147,
  },
  recentRuns: [
    { status: "SUCCESS", startedAt: "2026-11-24T09:00:00Z" },
    { status: "FAILURE", startedAt: "2026-11-17T09:00:00Z" },
  ],
  checkedAt: "2026-11-24T09:05:00Z",
};

function renderPreview(path: string, data = summary) {
  vi.mocked(getShareCardPreview).mockResolvedValue(data);
  return renderCard(path);
}

function renderCard(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/share-preview/:kind/:id" element={<ShareCardPage />} />
          <Route path="/w/:workspaceId/share-card/:kind/:id" element={<ShareCardPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("share card preview", () => {
  it("shows a limited summary and links to the gated Studio tab", async () => {
    renderPreview("/share-preview/task/19?workspace=2");

    await waitFor(() => expect(screen.getByRole("heading", { name: "Daily labels" })).toBeInTheDocument());
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Analytics")).toBeInTheDocument();
    expect(screen.getByText("Scheduling")).toBeInTheDocument();
    expect(screen.getByText("Next run")).toBeInTheDocument();
    expect(screen.getByLabelText("Latest 2 runs")).toBeInTheDocument();
    expect(screen.getByText("Latest 2 runs")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "One dot per run · oldest → newest" })).toBeInTheDocument();
    expect(screen.getByText("Failure")).toBeInTheDocument();
    expect(screen.getByText("2026-11-25 17:00:00")).toBeInTheDocument();
    expect(screen.getByText("Ended at")).toBeInTheDocument();
    expect(screen.getByText("2026-11-24 17:02:27")).toBeInTheDocument();
    expect(screen.getByText("Duration")).toBeInTheDocument();
    expect(screen.getByText("00:02:27")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy preview link" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Runnelo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View details/ })).toHaveAttribute(
      "href",
      "/w/2/studio?definition=job%3A19",
    );
  });

  it("shows start time and elapsed time for a running run", async () => {
    renderPreview("/share-preview/task/19?workspace=2", {
      ...summary,
      lastRun: {
        status: "RUNNING",
        startedAt: "2026-11-24T09:00:00Z",
        endedAt: null,
        durationSeconds: 120,
      },
    });

    expect(await screen.findByText("Started at")).toBeInTheDocument();
    expect(screen.getByText("Elapsed")).toBeInTheDocument();
    expect(screen.getByText("00:02:00")).toBeInTheDocument();
    expect(screen.queryByText("Ended at")).not.toBeInTheDocument();
  });
});

it("opens a workspace share link with real definition and run data", async () => {
  useWorkspaceStore.setState({ workspaces: [{ id: 2, name: "Analytics", status: "ENABLE", createTime: "" }] });
  vi.mocked(getJobFlow).mockResolvedValue({ id: 19, name: "Daily flow", type: "JOB_FLOW", status: "ONLINE" });
  vi.mocked(getFlowRuns).mockResolvedValue({
    data: [
      {
        id: "9",
        flowId: "19",
        name: "Daily flow",
        type: "JOB_FLOW",
        status: "SUCCESS",
        startTime: "2026-11-24 09:00:00",
        endTime: "2026-11-24 09:02:27",
        duration: 147,
        submitter: "1",
      },
    ],
    page: 1,
    pageSize: 12,
    total: 1,
  });

  renderCard("/w/2/share-card/workflow/19");

  expect(await screen.findByRole("heading", { name: "Daily flow" })).toBeInTheDocument();
  expect(screen.getByText("00:02:27")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Copy share link" })).toBeEnabled();
});
