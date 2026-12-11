import { enUSIntl, ProConfigProvider, zhCNIntl } from "@ant-design/pro-components";
import { QueryClientProvider } from "@tanstack/react-query";
import { App as AntApp, ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import zhCN from "antd/locale/zh_CN";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { HashRouter } from "react-router-dom";

import { AppErrorBoundary } from "@/app/AppErrorBoundary";
import { AppErrorFeedbackHost } from "@/app/AppErrorFeedback";
import { queryClient } from "@/app/queryClient";
import { useDarkPreview } from "@/app/useDarkPreview";
import { EnvironmentIdentityProvider } from "@/components/EnvironmentIdentity";
import { useAuthStore } from "@/stores/authStore";
import { appTheme } from "@/theme";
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
  const darkPreview = useDarkPreview();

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
      <ConfigProvider locale={antLocales[lang]} theme={darkPreview?.config ?? appTheme}>
        <ProConfigProvider intl={proIntls[lang]}>
          <AntApp
            {...(darkPreview ? { style: { colorScheme: "dark", backgroundColor: "var(--ant-color-bg-layout)" } } : {})}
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
