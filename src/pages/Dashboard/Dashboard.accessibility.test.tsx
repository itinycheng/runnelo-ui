import { useQuery } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";

import Dashboard from "./index";

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
vi.mock("@/stores/workspaceStore", () => ({
  useWorkspaceStore: (selector: (state: { currentId: number }) => unknown) => selector({ currentId: 1 }),
}));

describe("Dashboard screen reader labels", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  function renderDashboard(trend: object) {
    vi.mocked(useQuery).mockImplementation(({ queryKey }) => {
      if (queryKey.includes("trend")) return trend as never;
      if (queryKey.includes("dashboard")) {
        return { data: { totalTasks: 16, successTasks: 12, failedTasks: 3, runningTasks: 1 } } as never;
      }
      return { data: { data: [] }, isPending: false } as never;
    });
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );
  }

  it("names sections, chart data, and each run-list action distinctly", () => {
    renderDashboard({
      data: [
        { date: "2026-10-20", counts: {} },
        { date: "2026-10-21", counts: { SUCCESS: 12, FAILURE: 2, EXPECTED_FAILURE: 1 } },
      ],
    });

    expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Status Breakdown" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Task Run Trend" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View all Recent Failures" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View all Running Now" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /12 successful.*3 failed.*1 running/i })).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Task Run Trend" });
    const emptyDay = within(table).getByRole("row", { name: /2026-10-20/ });
    expect(within(emptyDay).getAllByRole("cell", { name: "0" })).toHaveLength(3);
  });

  it.each([
    [{ data: [] }, "No completed runs in this period"],
    [{ isLoadingError: true }, "Failed to load trend data"],
  ])("distinguishes trend results for %j", (result, label) => {
    renderDashboard(result);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
