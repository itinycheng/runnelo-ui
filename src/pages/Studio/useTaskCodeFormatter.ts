import type { FormInstance } from "antd";
import { useEffect, useRef, useState } from "react";

import type { SqlDialect } from "@/lib/sqlFormatter";
import type { JobInfo } from "@/types/entities";

async function formatShell(code: string) {
  const { print } = await import("sh-syntax");
  return print(code, { keepComments: true, indent: 2 });
}

export function useTaskCodeFormatter(
  form: Pick<FormInstance<JobInfo>, "getFieldValue" | "setFieldValue">,
  dialect: SqlDialect | "shell" | undefined,
  onFormatted: () => void,
  onError: () => void,
) {
  const [formatting, setFormatting] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const formatCode = async () => {
    const code: unknown = form.getFieldValue("subject");
    if (!dialect || formatting || typeof code !== "string" || !code.trim()) return;
    const id: unknown = form.getFieldValue("id");
    const type: unknown = form.getFieldValue("type");
    const draft = { id, type, subject: code };
    setFormatting(true);
    try {
      const formatted =
        dialect === "shell"
          ? await formatShell(code)
          : (await import("@/lib/sqlFormatter")).formatSql(code, dialect, {
              keywordCase: "upper",
              paramTypes: { named: [":"], custom: [{ regex: String.raw`\$\{[^}]+\}` }] },
            });
      const current = Object.entries(draft).every(([field, value]) => form.getFieldValue(field) === value);
      if (!mounted.current || !current || formatted === code) return;

      form.setFieldValue("subject", formatted);
      onFormatted();
    } catch {
      if (mounted.current) onError();
    } finally {
      if (mounted.current) setFormatting(false);
    }
  };

  return { canFormat: Boolean(dialect), formatCode, formatting };
}
