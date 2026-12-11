import "./i18n";
import "@fontsource-variable/geist/wght.css";
import "./global.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App";
import { APP } from "./config";

async function bootstrap() {
  document.title = APP.name;

  // Vite replaces this flag so only builds configured for mock mode include the client.
  if (__ENABLE_MOCK__) {
    const { worker } = await import("./mocks/browser");
    await worker.start({ onUnhandledRequest: "bypass" });
  }

  const root = document.getElementById("root");
  if (root === null) throw new Error("Missing application root element");
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap().catch((err: unknown) => {
  console.error("[bootstrap] failed", err);
});
