import { fireEvent, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { ok } from "@/mocks/lib/response";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import FlowSelect from "./FlowSelect";
import { CatalogSelect } from "./RemoteMultiSelect";

const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

it("recovers from a non-array response without clearing the selected workflow", async () => {
  useWorkspaceStore.setState({ currentId: 1 });
  server.use(
    http.get("/api/jobFlow/idNameMapList", () => HttpResponse.html("<!doctype html><title>Runnelo</title>"), {
      once: true,
    }),
    http.get("/api/jobFlow/idNameMapList", () => ok([{ id: 3, name: "Nightly workflow" }])),
  );
  const onChange = vi.fn();

  render(<FlowSelect value={3} onChange={onChange} />);

  expect(await screen.findByText("Couldn't load workflows.")).toBeInTheDocument();
  expect(screen.getByRole("combobox")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));

  expect(await screen.findByText("Nightly workflow (#3)")).toBeInTheDocument();
  expect(screen.queryByText("Couldn't load workflows.")).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});

const htmlResponse = "<!doctype html><title>Runnelo</title>";

it.each([
  { source: "response", cachedOptions: undefined },
  { source: "cached HTML", cachedOptions: htmlResponse },
  { source: "cached array", cachedOptions: [null] },
])("preserves the selected catalog after recovering from $source", async ({ cachedOptions }) => {
  useWorkspaceStore.setState({ currentId: 1 });
  server.use(http.get("/api/catalog/list", () => ok([{ id: 5, name: "Hive catalog", type: "HIVE", createSql: "" }])));
  if (cachedOptions === undefined) {
    server.use(http.get("/api/catalog/list", () => HttpResponse.html(htmlResponse), { once: true }));
  } else {
    queryClient.setQueryData(queryKeys.options(1, "catalogs", []), cachedOptions);
  }
  const onChange = vi.fn();

  render(<CatalogSelect value={[5]} onChange={onChange} />);

  expect(await screen.findByText("Couldn't load options.")).toBeInTheDocument();
  expect(screen.getByRole("combobox")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));

  expect(await screen.findByText("Hive catalog · HIVE")).toBeInTheDocument();
  expect(screen.queryByText("Couldn't load options.")).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});
