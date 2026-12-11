import { defineConfig } from "vite";

import { readApiEnvironment, sharedViteOptions } from "./vite.shared";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const api = readApiEnvironment(mode);
  const shared = sharedViteOptions(api);
  if (api.mode !== "proxy") return shared;

  return {
    ...shared,
    server: {
      proxy: {
        [api.baseURL]: {
          target: api.proxyTarget,
          changeOrigin: true,
          // Strip the frontend prefix while keeping a slash before the path or query.
          rewrite: (requestPath: string) => {
            const path = requestPath.slice(api.baseURL.length);
            return path.startsWith("/") ? path : `/${path}`;
          },
        },
      },
    },
  };
});
