import { useEffect, useRef, useState } from "react";
import type { FormInstance } from "antd";
import { format as formatSql, type SqlLanguage } from "sql-formatter";
import type { JobInfo } from "@/types/entities";

async function formatShell(code: string) {
  const { print } = await import("sh-syntax");
  return print(code, { keepComments: true, indent: 2 });
}

export function useTaskCodeFormatter(
  form: Pick<FormInstance<JobInfo>, "getFieldValue" | "setFieldValue">,
  sqlDialect: SqlLanguage | undefined,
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
    const code = form.getFieldValue("subject");
    if (formatting || typeof code !== "string" || !code.trim()) return;
    const draft = { id: form.getFieldValue("id"), type: form.getFieldValue("type"), subject: code };
    setFormatting(true);
    try {
      const formatted = sqlDialect
        ? formatSql(code, {
            language: sqlDialect,
            keywordCase: "upper",
            paramTypes: { named: [":"], custom: [{ regex: String.raw`\$\{[^}]+\}` }] },
          })
        : await formatShell(code);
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

  return { formatCode, formatting };
}
