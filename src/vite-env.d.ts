/// <reference types="vite/client" />

declare const __APP_NAME__: string;
declare const __APP_VERSION__: string;

declare const __API_BASE_URL__: string;
declare const __API_TIMEOUT__: number;
declare const __ENABLE_MOCK__: boolean;

interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  /** Optional per-mode environment marker settings. */
  readonly VITE_ENV_LABEL?: string;
  readonly VITE_ENV_COLOR?: string;
  readonly VITE_ENV_HEADER?: string;
  readonly VITE_ENV_WATERMARK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
