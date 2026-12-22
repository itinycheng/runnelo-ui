import { EyeInvisibleOutlined, EyeOutlined, LockOutlined, UserOutlined } from "@ant-design/icons";
import { Alert, App as AntApp, Button, Card, Flex, Form, Input, Spin, Typography } from "antd";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import { getLoginConfig, type LoginConfig } from "@/api/auth";
import BrandLogo from "@/components/BrandLogo";
import { EnvironmentHeader, EnvironmentWatermark } from "@/components/EnvironmentIdentity";
import { LOGIN_PATH } from "@/router/paths";
import { useAuthStore } from "@/stores/authStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { loginCardStyle, loginPageStyle } from "./Login.styles";
import LoginBackground from "./LoginBackground";
import { localLoginErrorMessage } from "./loginError";
import {
  addReauthentication,
  clearUrlSearch,
  consumeReturnTo,
  readSsoCallback,
  rememberReturnTo,
  safeReturnTo,
  savedReturnTo,
} from "./sso";

interface LoginFormValues {
  username: string;
  password: string;
}

/** LOCAL (password) login form with demo-credential prefill + hint. */
function LocalLoginForm({ onFinish, loading }: { onFinish: (values: LoginFormValues) => void; loading: boolean }) {
  const { t } = useTranslation();
  const [passwordVisible, setPasswordVisible] = useState(false);
  return (
    <Form<LoginFormValues>
      onFinish={onFinish}
      autoComplete="off"
      layout="vertical"
      size="large"
      initialValues={{ username: "admin", password: "111111" }}
    >
      <Form.Item
        name="username"
        label={t("login.username")}
        rules={[{ required: true, message: t("login.usernameRequired") }]}
      >
        <Input prefix={<UserOutlined />} placeholder={t("login.username")} data-testid="username-input" />
      </Form.Item>
      <Form.Item
        name="password"
        label={t("login.password")}
        rules={[{ required: true, message: t("login.passwordRequired") }]}
      >
        <Input
          type={passwordVisible ? "text" : "password"}
          prefix={<LockOutlined aria-hidden />}
          suffix={
            <Button
              type="text"
              size="small"
              aria-label={t(passwordVisible ? "login.hidePassword" : "login.showPassword")}
              aria-pressed={passwordVisible}
              icon={passwordVisible ? <EyeOutlined aria-hidden /> : <EyeInvisibleOutlined aria-hidden />}
              onClick={() => {
                setPasswordVisible((visible) => !visible);
              }}
            />
          }
          placeholder={t("login.password")}
          data-testid="password-input"
        />
      </Form.Item>
      <Form.Item>
        <Button type="primary" htmlType="submit" loading={loading} block data-testid="login-button">
          {t("login.loginButton")}
        </Button>
      </Form.Item>
      <Typography.Text type="secondary" className="app-meta-text" style={{ display: "block", textAlign: "center" }}>
        {t("login.demoHint")}
      </Typography.Text>
    </Form>
  );
}

/** SSO (CAS/OIDC) redirect panel. */
function SsoLoginPanel({ ssoLoginUrl, onRedirect }: { ssoLoginUrl: string; onRedirect: () => void }) {
  const { t } = useTranslation();
  return (
    <Flex vertical gap={16} align="center" style={{ padding: "24px 0" }}>
      <Typography.Text type="secondary">{t("login.ssoRedirectHint")}</Typography.Text>
      <Button type="primary" size="large" block href={ssoLoginUrl} onClick={onRedirect} data-testid="sso-login-button">
        {t("login.ssoLogin")}
      </Button>
    </Flex>
  );
}

function useReturnToPath() {
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from;
  return safeReturnTo(
    from?.pathname != null ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}` : savedReturnTo(),
  );
}

/** Exchanges SSO callback credentials (?ticket= / ?code= before the hash) for SSO deployments. */
function useSsoCallbackLogin(returnTo: string, enabled: boolean) {
  const location = useLocation();
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const [callback] = useState(() => readSsoCallback(window.location.search));
  const [loginFinished, setLoginFinished] = useState(callback == null);
  const callbackStarted = useRef(false);
  const loginFailed = new URLSearchParams(location.search).get("loginFailed") === "1";

  useEffect(() => {
    if (!callback || !enabled || callbackStarted.current) return;
    callbackStarted.current = true;
    clearUrlSearch();
    void login(callback)
      .then(() => void navigate(consumeReturnTo(returnTo), { replace: true }))
      .catch(() => void navigate(`${LOGIN_PATH}?loginFailed=1`, { replace: true }))
      .finally(() => {
        setLoginFinished(true);
      });
  }, [callback, enabled, login, navigate, returnTo]);

  return { loginFinished, loginFailed };
}

function useLoginConfig() {
  const [loginConfig, setLoginConfig] = useState<LoginConfig | null>();

  useEffect(() => {
    let mounted = true;
    getLoginConfig()
      .then((config) => {
        if (mounted) setLoginConfig(config);
      })
      .catch(() => {
        if (mounted) setLoginConfig(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return loginConfig;
}

function useLocalLogin(returnTo: string) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const [submitting, setSubmitting] = useState(false);

  const handleLocalLogin = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      await login({ username: values.username, password: values.password });
      clearUrlSearch();
      void message.success(t("login.loginSuccess"));
      await navigate(returnTo, { replace: true });
    } catch (error: unknown) {
      void message.error(localLoginErrorMessage(error, t("login.loginFailed")));
    } finally {
      setSubmitting(false);
    }
  };

  return { submitting, handleLocalLogin };
}

export default function Login() {
  const { t } = useTranslation();
  const returnTo = useReturnToPath();
  const loginConfig = useLoginConfig();
  const ssoEnabled =
    loginConfig != null && loginConfig.authType !== "LOCAL" && isNonEmptyString(loginConfig.ssoLoginUrl);
  const { loginFinished, loginFailed } = useSsoCallbackLogin(returnTo, ssoEnabled);
  const { submitting, handleLocalLogin } = useLocalLogin(returnTo);

  return (
    <Flex justify="center" align="center" style={loginPageStyle}>
      <LoginBackground />
      <EnvironmentWatermark login />
      <Card style={loginCardStyle}>
        <div className="environment-login-header">
          <EnvironmentHeader />
        </div>
        <BrandLogo height={38} style={{ display: "flex", justifyContent: "center", margin: "0 auto 24px" }} />
        {loginConfig === undefined || (ssoEnabled && !loginFinished) ? (
          <Flex justify="center" style={{ padding: 24 }}>
            <Spin data-testid="login-config-loading" />
          </Flex>
        ) : loginConfig?.authType === "LOCAL" ? (
          <LocalLoginForm onFinish={handleLocalLogin} loading={submitting} />
        ) : ssoEnabled ? (
          <SsoLoginPanel
            ssoLoginUrl={addReauthentication(loginConfig.ssoLoginUrl, loginConfig.authType, loginFailed)}
            onRedirect={() => {
              rememberReturnTo(returnTo);
            }}
          />
        ) : (
          <Alert type="error" showIcon title={t("login.configLoadFailed")} />
        )}
      </Card>
    </Flex>
  );
}
