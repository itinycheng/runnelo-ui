import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";

import RunList from "./RunList";

vi.mock("@tanstack/react-query", () => ({
  useMutation: vi.fn(),
  useQuery: vi.fn(),
  useQueryClient: vi.fn(),
}));
vi.mock("@ant-design/pro-components", () => ({
  ProTable: ({
    locale,
    toolbar,
    dataSource = [],
  }: {
    locale?: { emptyText?: ReactNode };
    toolbar?: { search?: ReactNode };
    dataSource?: Array<{ id?: string; name?: string }>;
  }) => (
    <div data-testid="pro-table">
      {toolbar?.search}
      {dataSource.map((row) => (
        <span key={row.id}>{row.name}</span>
      ))}
      {locale?.emptyText}
    </div>
  ),
}));
vi.mock("@/stores/workspaceStore", () => ({
  useWorkspaceStore: (selector: (state: { currentId: number }) => unknown) => selector({ currentId: 1 }),
}));

function renderRunList(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RunList />
    </MemoryRouter>,
  );
}

describe("RunList", () => {
  const refetch = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("en");
    vi.mocked(useMutation).mockReturnValue({ mutate: vi.fn() } as never);
    vi.mocked(useQueryClient).mockReturnValue({ invalidateQueries: vi.fn() } as never);
  });

  it("keeps a trend status separate from its group until the user selects the group", async () => {
    vi.mocked(useQuery).mockReturnValue({} as never);
    renderRunList("/runs?status=FAILURE&exact=true");

    expect(screen.getByRole("button", { name: "Failure ×" })).toHaveAttribute("aria-pressed", "true");
    const group = screen.getByRole("button", { name: "Failed" });
    expect(group).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(group);
    expect(screen.getByRole("button", { name: "Failed" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "Failure ×" })).not.toBeInTheDocument();
  });

  it("keeps stale rows visible and reports a failed refresh inline", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: { data: [{ id: "run-1", name: "stale-run" }], total: 1, page: 1, pageSize: 10 },
      isFetching: false,
      isError: true,
      isRefetchError: true,
      refetch,
    } as never);

    renderRunList();

    expect(screen.getByRole("alert")).toHaveTextContent("Runs data may be out of date");
    expect(screen.getByTestId("pro-table")).toBeVisible();
    expect(screen.getByText("stale-run")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it("replaces the empty table region with a retryable initial-load error", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: undefined,
      isFetching: false,
      isError: true,
      isRefetchError: false,
      refetch,
    } as never);

    renderRunList();

    expect(screen.getByTestId("page-load-error")).toHaveTextContent("Failed to load runs");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalledOnce();
  });
  it("shows the time range field directly after clicking Start Time", async () => {
    vi.mocked(useQuery).mockReturnValue({} as never);
    renderRunList();

    expect(screen.queryByPlaceholderText("From")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start Time" }));
    await waitFor(() => {
      expect(screen.getByPlaceholderText("From")).toBeVisible();
      expect(screen.getByPlaceholderText("To")).toBeVisible();
    });
  });

  it("shows the selected range on the toolbar and clears it in one click", async () => {
    vi.mocked(useQuery).mockReturnValue({} as never);
    renderRunList();

    await userEvent.click(screen.getByRole("button", { name: "Start Time" }));
    const from = await screen.findByPlaceholderText("From");
    await userEvent.click(from);
    fireEvent.change(from, { target: { value: "2026-12-27 08:00:00" } });
    await userEvent.keyboard("{Enter}");

    const to = screen.getByPlaceholderText("To");
    await userEvent.click(to);
    fireEvent.change(to, { target: { value: "2026-12-27 09:00:00" } });
    await userEvent.keyboard("{Enter}");

    expect(
      await screen.findByRole("button", { name: "Start Time: 2026-12-27 08:00:00 – 2026-12-27 09:00:00" }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Clear start time range" }));
    expect(screen.getByRole("button", { name: "Start Time" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Clear start time range" })).not.toBeInTheDocument();
  });
});
