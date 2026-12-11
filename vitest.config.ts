import { availableParallelism } from "node:os";
import path from "node:path";

import { defineConfig, mergeConfig } from "vitest/config";

import { readApiEnvironment, sharedViteOptions } from "./vite.shared";

export default defineConfig(({ mode }) => {
  const api = readApiEnvironment(mode);
  return mergeConfig(sharedViteOptions(api), {
    resolve: {
      alias: {
        "@ant-design/pro-components": path.resolve(
          import.meta.dirname,
          "./node_modules/@ant-design/pro-components/es/index.js",
        ),
      },
    },
    test: {
      globals: true,
      environment: "jsdom",
      // Leave a CPU for the Vitest coordinator on smaller CI runners.
      maxWorkers: Math.min(8, Math.max(1, availableParallelism() - 1)),
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.{test,spec}.{ts,tsx}"],
      css: false,
      server: {
        deps: {
          inline: ["@ant-design/pro-components"],
        },
      },
    },
  });
});
