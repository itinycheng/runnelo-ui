import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { HashRouter, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";

import { authHandlers } from "@/mocks/handlers/auth";
import { ok } from "@/mocks/lib/response";
import { DASHBOARD_PATH, LOGIN_PATH } from "@/router/paths";
import { useAuthStore } from "@/stores/authStore";

import Login from "./index";

const server = setupServer(...authHandlers);

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterEach(() => {
  server.resetHandlers();
  useAuthStore.getState().clearSession();
  window.history.replaceState(null, "", "/");
});
afterAll(() => {
  server.close();
});

function renderLogin() {
  render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>,
  );
}

it("shows the password form when the mock returns LOCAL", async () => {
  renderLogin();

  expect(await screen.findByLabelText("Password")).toBeVisible();
});

it.each([
  ["the configuration request fails", () => new HttpResponse(null, { status: 503 })],
  ["the server returns an unsupported mode", () => ok({ authType: "unknown" })],
  ["the server omits the SSO URL", () => ok({ authType: "cas", ssoLoginUrl: null })],
])("shows a configuration error when %s", async (_, response) => {
  server.use(http.get("/api/login/config", () => response()));
  renderLogin();

  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the login configuration");
  expect(screen.queryByTestId("password-input")).not.toBeInTheDocument();
});

it.each([
  ["CAS", "ticket=test-ticket", { ticket: "test-ticket" }],
  ["OIDC", "code=test-code&state=test-state", { code: "test-code", state: "test-state" }],
])("completes a %s callback with parameters before the hash", async (_, search, credentials) => {
  let exchangedCredentials: unknown;
  server.use(
    http.post("/api/login", async ({ request }) => {
      exchangedCredentials = await request.json();
      return ok({ token: "sso-token", workspaceId: null });
    }),
    http.get("/api/user/info", () => ok({ name: "sso-user", roles: {}, avatar: null })),
    http.get("/api/workspace/list", () => ok([])),
  );
  window.history.replaceState(null, "", `/?${search}#${LOGIN_PATH}`);

  render(
    <HashRouter>
      <Routes>
        <Route path={LOGIN_PATH} element={<Login />} />
        <Route path={DASHBOARD_PATH} element={<h1>Dashboard</h1>} />
      </Routes>
    </HashRouter>,
  );

  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeVisible();
  expect(exchangedCredentials).toEqual(credentials);
  expect(window.location.search).toBe("");
});
