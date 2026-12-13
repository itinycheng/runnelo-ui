import { enUSIntl, ProConfigProvider, zhCNIntl } from "@ant-design/pro-components";
import { QueryClientProvider } from "@tanstack/react-query";
import { App as AntApp, ConfigProvider, type ThemeConfig } from "antd";
import enUS from "antd/locale/en_US";
import zhCN from "antd/locale/zh_CN";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { HashRouter } from "react-router-dom";

import { AppErrorBoundary } from "@/app/AppErrorBoundary";
import { AppErrorFeedbackHost } from "@/app/AppErrorFeedback";
import { queryClient } from "@/app/queryClient";
import { EnvironmentIdentityProvider } from "@/components/EnvironmentIdentity";
import { useAuthStore } from "@/stores/authStore";
import { useThemeStore } from "@/stores/themeStore";
import { appThemes } from "@/theme";
import { AUTH_EXPIRED_EVENT } from "@/utils/request";

import AppRouter from "./router";

const antLocales = { en: enUS, zh: zhCN };
const proIntls = { en: enUSIntl, zh: zhCNIntl };

function EnvironmentAwareRouter() {
  return (
    <EnvironmentIdentityProvider>
      <AppRouter />
    </EnvironmentIdentityProvider>
  );
}

function ThemedApplication() {
  const { i18n } = useTranslation();
  const lang: "en" | "zh" = i18n.language === "zh" ? "zh" : "en";
  const appearance = useThemeStore((state) => state.appearance);
  const themeConfig = useMemo<ThemeConfig>(() => {
    const config = appThemes[appearance].config;
    // Give ProComponents a fresh style cache key on each appearance change.
    // Its generated styles remain in the document when their pages unmount.
    return { ...config, algorithm: (seed, mapToken) => config.algorithm(seed, mapToken) };
  }, [appearance]);

  useLayoutEffect(() => {
    // Ant Design popups mount under body and inherit the document's color scheme.
    const { style } = document.documentElement;
    const previousColorScheme = style.colorScheme;
    style.colorScheme = appearance;
    return () => {
      style.colorScheme = previousColorScheme;
    };
  }, [appearance]);

  useEffect(() => {
    const onAuthExpired = () => {
      useAuthStore.getState().clearSession();
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onAuthExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, onAuthExpired);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={antLocales[lang]} theme={themeConfig}>
        <ProConfigProvider intl={proIntls[lang]}>
          <AntApp
            style={{ backgroundColor: "var(--ant-color-bg-layout)" }}
            notification={{
              placement: "topRight",
              maxCount: 3,
              stack: { threshold: 3 },
              duration: 8,
              showProgress: true,
              pauseOnHover: true,
            }}
          >
            <AppErrorFeedbackHost />
            <AppErrorBoundary>
              <EnvironmentAwareRouter />
            </AppErrorBoundary>
          </AntApp>
        </ProConfigProvider>
      </ConfigProvider>
    </QueryClientProvider>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ThemedApplication />
    </HashRouter>
  );
}
