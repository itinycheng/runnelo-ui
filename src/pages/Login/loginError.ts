import { isAxiosError } from "axios";

export function localLoginErrorMessage(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return error instanceof Error ? error.message : fallback;
  const body = error.response?.data as { message?: string; desc?: string } | undefined;
  return body?.message ?? body?.desc ?? fallback;
}
