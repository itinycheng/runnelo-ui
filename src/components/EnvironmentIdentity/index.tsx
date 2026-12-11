import "./styles.css";

import { createContext, type CSSProperties, type ReactNode, useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { type EnvironmentIdentity, getEnvironmentIdentity } from "@/api/environment";

type IdentityState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; identity: EnvironmentIdentity | null };

const EnvironmentIdentityContext = createContext<IdentityState>({ status: "loading" });

export function EnvironmentIdentityProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<IdentityState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void getEnvironmentIdentity()
      .then((identity) => {
        if (active) setState({ status: "ready", identity });
      })
      .catch(() => {
        if (active) setState({ status: "error" });
      });
    return () => {
      active = false;
    };
  }, []);

  return <EnvironmentIdentityContext.Provider value={state}>{children}</EnvironmentIdentityContext.Provider>;
}

function useEnvironmentIdentity() {
  return useContext(EnvironmentIdentityContext);
}

/** Fixed visual cue in the application header or above the login form. */
export function EnvironmentHeader() {
  const state = useEnvironmentIdentity();
  const { t } = useTranslation();
  const identity = state.status === "ready" ? state.identity : null;
  const configuredLabel = identity?.showLabel === true ? identity.label : "";
  const label = state.status === "error" ? t("environment.unknown") : configuredLabel;
  return (
    <>
      {identity?.header === true && (
        <span
          className="environment-header__top-line"
          data-testid="environment-header-line"
          aria-hidden="true"
          style={{ backgroundColor: identity.color }}
        />
      )}
      {label && (
        <span className="environment-header__label" data-testid="environment-header" title={label}>
          {label}
        </span>
      )}
    </>
  );
}

/** Sparse, noninteractive text across the current workspace or login background. */
export function EnvironmentWatermark({ login = false }: { login?: boolean }) {
  const state = useEnvironmentIdentity();
  if (state.status !== "ready" || state.identity?.watermark !== true) return null;

  const { label } = state.identity;
  return (
    <div
      className={`environment-watermark${login ? " environment-watermark--login" : ""}`}
      data-testid="environment-watermark"
      aria-hidden="true"
      style={{ "--environment-color": state.identity.color } as CSSProperties}
    >
      <div className="environment-watermark__grid">
        {Array.from({ length: 42 }, (_, index) => (
          <span key={index}>{label}</span>
        ))}
      </div>
    </div>
  );
}
