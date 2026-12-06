import type { ReactNode } from "react";
import { ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { http } from "msw";
import { setupServer } from "msw/node";
import { createCatalog, createDataSource, createWorker, getCatalogs, getDataSources, getWorkers } from "@/api/admin";
import { createAlertRule, getAlertRules } from "@/api/alert";
import { adminHandlers } from "@/mocks/handlers/admin";
import { alertRuleHandlers } from "@/mocks/handlers/alert";
import { ok } from "@/mocks/lib/response";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import AlertRuleList from "./AlertRuleList";
import CatalogList from "./CatalogList";
import DataSourceList from "./DataSourceList";
import WorkerList from "./WorkerList";

vi.mock("@/components/CodeEditor", () => ({
  default: ({ value, placeholder }: { value: string; placeholder: string }) => (
    <textarea readOnly value={value} placeholder={placeholder} />
  ),
}));

const server = setupServer(...adminHandlers, ...alertRuleHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => useWorkspaceStore.setState({ currentId: 1 }));

const catalog = { name: "Review catalog", type: "MEMORY", createSql: "CREATE CATALOG review;" } as const;
const worker = {
  name: "Review worker",
  role: "ACTIVE",
  ip: "127.0.0.1",
  port: "9527",
  grpcPort: 9528,
  environments: [{ name: "JAVA_HOME", value: "/opt/java" }],
} satisfies Parameters<typeof createWorker>[0];
const alert = {
  name: "Review alert",
  type: "FEI_SHU",
  config: { webhook: "https://example.com/webhook", content: { topic: "run" } },
} as const;
const datasource = {
  name: "Review data source",
  type: "MYSQL",
  params: { url: "jdbc:mysql://localhost:3306/review", username: "review", properties: { useSSL: "false" } },
} as const;

function renderList(list: ReactNode) {
  render(<ConfigProvider locale={enUS}>{list}</ConfigProvider>);
}

async function clickRowAction(recordName: string, actionName: string) {
  const cell = await screen.findByText(recordName);
  const row = cell.closest("tr")!;
  fireEvent.click(within(row).getByRole("button", { name: actionName }));
}

it.each([
  {
    page: "Catalog",
    Page: CatalogList,
    original: catalog,
    create: () => createCatalog(catalog),
    read: getCatalogs,
    checkForm: async () =>
      expect(await screen.findByPlaceholderText("Please enter the Catalog create DDL")).toHaveValue(catalog.createSql),
  },
  {
    page: "Worker",
    Page: WorkerList,
    original: worker,
    create: () => createWorker(worker),
    read: getWorkers,
    checkForm: async () => expect(await screen.findByDisplayValue("/opt/java")).toBeInTheDocument(),
  },
  {
    page: "Alert Rule",
    Page: AlertRuleList,
    original: alert,
    create: () => createAlertRule(alert),
    read: getAlertRules,
    checkForm: async () => expect(await screen.findByTestId("input-webhook")).toHaveValue(alert.config.webhook),
  },
  {
    page: "Data Source",
    saveLabel: "Save",
    Page: DataSourceList,
    original: datasource,
    create: () => createDataSource(datasource),
    read: getDataSources,
    checkForm: async () => expect(await screen.findByTestId("input-url")).toHaveValue(datasource.params.url),
  },
])(
  "$page preserves its edit fields and refreshes after save and delete",
  async ({ Page, original, create, read, checkForm, saveLabel }) => {
    await create();
    renderList(<Page />);
    await clickRowAction(original.name, "Edit");
    await checkForm();
    const nameInput = await screen.findByTestId("input-name");
    expect(nameInput).toHaveValue(original.name);

    const updatedName = `${original.name} updated`;
    fireEvent.change(nameInput, { target: { value: updatedName } });
    fireEvent.click(screen.getByRole("button", { name: saveLabel ?? "OK" }));
    expect(await screen.findByText(updatedName)).toBeInTheDocument();
    expect((await read()).data.find(({ name }) => name === updatedName)).toMatchObject({
      ...original,
      name: updatedName,
    });

    await clickRowAction(updatedName, "Delete");
    fireEvent.click(await screen.findByRole("button", { name: "OK" }));
    await waitFor(() => expect(screen.queryByText(updatedName)).not.toBeInTheDocument());
  },
);

it("tests a data source connection using the selected row ID", async () => {
  await createDataSource(datasource);
  const selected = (await getDataSources()).data.find(({ name }) => name === datasource.name);
  const testConnection = vi.fn();
  server.use(
    http.get("/api/datasource/test/:id", ({ params }) => {
      testConnection(params.id);
      return ok(true);
    }),
  );
  renderList(<DataSourceList />);
  await clickRowAction(datasource.name, "Test Connection");
  expect(await screen.findByText("Connection successful")).toBeInTheDocument();
  const row = screen.getByText(datasource.name).closest("tr")!;
  expect(within(row).getByText("Passed")).toBeInTheDocument();
  expect(row.querySelector("time")).toHaveAttribute("datetime", expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/));
  expect(testConnection).toHaveBeenCalledWith(selected?.id);
});

it("shows the server total for the selected data source type", async () => {
  const { total } = await getDataSources({ page: 1, pageSize: 1, type: "HIVE" });
  const count = total === 1 ? "1 connection" : `${total} connections`;

  renderList(<DataSourceList />);
  fireEvent.click(screen.getByRole("button", { name: "Hive" }));

  const results = await screen.findByRole("region", { name: "Hive" });
  expect(await within(results).findByText(count)).toBeInTheDocument();
});
