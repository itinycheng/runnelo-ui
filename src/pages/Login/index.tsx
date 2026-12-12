import { EyeInvisibleOutlined, EyeOutlined, LockOutlined, UserOutlined } from "@ant-design/icons";
import { Alert, App as AntApp, Button, Card, Flex, Form, Input, Spin, Typography } from "antd";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import { getLoginConfig } from "@/api/auth";
import BrandLogo from "@/components/BrandLogo";
import { EnvironmentHeader, EnvironmentWatermark } from "@/components/EnvironmentIdentity";
import { LOGIN_PATH } from "@/router/paths";
import { useAuthStore } from "@/stores/authStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { loginCardStyle, loginPageStyle } from "./Login.styles";
import LoginBackground from "./LoginBackground";
import { localLoginErrorMessage } from "./loginError";
import { addReauthentication, consumeReturnTo, readSsoCallback, rememberReturnTo, safeReturnTo } from "./sso";

interface LoginFormValues {
  username: string;
  password: string;
}

type LoginConfig = Awaited<ReturnType<typeof getLoginConfig>>;

/** LOCAL (password) login form with demo-credential prefill + hint. */
function LocalLoginForm({
  form,
  onFinish,
  loading,
}: {
  form: ReturnType<typeof Form.useForm<LoginFormValues>>[0];
  onFinish: (values: LoginFormValues) => void;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const [passwordVisible, setPasswordVisible] = useState(false);
  return (
    <Form<LoginFormValues>
      form={form}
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

function useLoginBootstrap() {
  const [callback] = useState(() => readSsoCallback(window.location.search));
  const [ssoDone, setSsoDone] = useState(callback == null);
  // Undefined while loading, null after a failed request.
  const [loginConfig, setLoginConfig] = useState<LoginConfig | null>();
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((state) => state.login);
  const loginSso = useAuthStore((state) => state.loginSso);
  const callbackStarted = useRef(false);
  const ssoFailed = new URLSearchParams(location.search).get("ssoFailed") === "1";
  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
  const returnTo = safeReturnTo(`${from?.pathname ?? ""}${from?.search ?? ""}`);

  useEffect(() => {
    if (!callback || callbackStarted.current) return;
    callbackStarted.current = true;
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    void loginSso(callback)
      .then(() => {
        void navigate(consumeReturnTo(), { replace: true });
      })
      .catch(() => void navigate(`${LOGIN_PATH}?ssoFailed=1`, { replace: true }))
      .finally(() => {
        setSsoDone(true);
      });
  }, [callback, loginSso, navigate]);

  useEffect(() => {
    if (!ssoDone || loginConfig !== undefined) return;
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
  }, [ssoDone, loginConfig]);

  return {
    loginConfig,
    ssoFailed,
    login,
    navigate,
    returnTo,
  };
}

export default function Login() {
  const [form] = Form.useForm<LoginFormValues>();
  const { message } = AntApp.useApp();
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const { loginConfig, ssoFailed, login, navigate, returnTo } = useLoginBootstrap();

  const handleSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      await login(values.username, values.password);
      message.success(t("login.loginSuccess"));
      await navigate(returnTo, { replace: true });
    } catch (error: unknown) {
      void message.error(localLoginErrorMessage(error, t("login.loginFailed")));
      form.setFieldsValue({ password: "" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Flex justify="center" align="center" style={loginPageStyle}>
      <LoginBackground />
      <EnvironmentWatermark login />
      <Card style={loginCardStyle}>
        <div className="environment-login-header">
          <EnvironmentHeader />
        </div>
        <BrandLogo height={38} style={{ display: "flex", justifyContent: "center", margin: "0 auto 24px" }} />
        {loginConfig === undefined ? (
          <Flex justify="center" style={{ padding: 24 }}>
            <Spin data-testid="login-config-loading" />
          </Flex>
        ) : loginConfig?.authType === "LOCAL" ? (
          <LocalLoginForm form={form} onFinish={handleSubmit} loading={submitting} />
        ) : isNonEmptyString(loginConfig?.ssoLoginUrl) ? (
          <SsoLoginPanel
            ssoLoginUrl={addReauthentication(loginConfig.ssoLoginUrl, loginConfig.authType, ssoFailed)}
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
