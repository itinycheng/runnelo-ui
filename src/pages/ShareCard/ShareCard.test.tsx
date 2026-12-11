import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { getShareCardPreview } from "@/api/shareCard";
import type { ShareCardSummary } from "@/types/shareCard";

import ShareCardPage from "./index";

vi.mock("@/api/shareCard", () => ({ getShareCardPreview: vi.fn() }));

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
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/share-preview/:kind/:id" element={<ShareCardPage />} />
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
      "/studio?definition=job%3A19&workspace=2",
    );
  });

  it("keeps the page toolbar out of an embedded card", async () => {
    renderPreview("/share-preview/task/19?workspace=2&embed=1");

    expect(await screen.findByRole("heading", { name: "Daily labels" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy preview link" })).not.toBeInTheDocument();
    expect(
      screen.queryByText("Development preview. This link is only available on this machine."),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Runnelo" })).toBeInTheDocument();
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
