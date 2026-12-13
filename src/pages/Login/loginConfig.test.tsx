import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";

import { authHandlers } from "@/mocks/handlers/auth";
import { ok } from "@/mocks/lib/response";

import Login from "./index";

const server = setupServer(...authHandlers);

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterEach(() => {
  server.resetHandlers();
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
