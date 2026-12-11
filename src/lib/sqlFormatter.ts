import { clickhouse, formatDialect, type FormatOptionsWithDialect, hive, mysql, sql } from "sql-formatter";

const dialects = { clickhouse, hive, mysql, sql };

export type SqlDialect = keyof typeof dialects;

export function formatSql(code: string, language: SqlDialect, options?: Omit<FormatOptionsWithDialect, "dialect">) {
  return formatDialect(code, { ...options, dialect: dialects[language] });
}
