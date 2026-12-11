import path from "node:path";

import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";

import pkg from "./package.json";
import { parseApiEnvironment } from "./src/config/apiEnvironment";

export function readApiEnvironment(mode: string) {
  return parseApiEnvironment(loadEnv(mode, import.meta.dirname, "VITE_"));
}

export function sharedViteOptions(api: ReturnType<typeof readApiEnvironment>) {
  return {
    define: {
      __APP_NAME__: JSON.stringify(pkg.appTitle),
      __APP_VERSION__: JSON.stringify(pkg.version),
      __API_BASE_URL__: JSON.stringify(api.baseURL),
      __API_TIMEOUT__: JSON.stringify(api.timeout),
      __ENABLE_MOCK__: JSON.stringify(api.mode === "mock"),
    },
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
  };
}
