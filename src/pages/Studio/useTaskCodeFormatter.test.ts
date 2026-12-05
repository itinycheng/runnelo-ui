import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { print } from "sh-syntax";
import { useTaskCodeFormatter } from "./useTaskCodeFormatter";

vi.mock("sh-syntax", () => ({ print: vi.fn() }));

it("keeps a Shell draft edited while formatting is in progress", async () => {
  const source = { id: 123, type: "SHELL", subject: "echo   first" };
  const form = {
    getFieldValue: (key: unknown) => source[key as keyof typeof source],
    setFieldValue: vi.fn(),
  };
  let finishFormatting!: (formatted: string) => void;
  vi.mocked(print).mockReturnValueOnce(
    new Promise((resolve) => {
      finishFormatting = resolve;
    }),
  );
  const onFormatted = vi.fn();
  const onError = vi.fn();
  const { result } = renderHook(() => useTaskCodeFormatter(form, undefined, onFormatted, onError));

  let formatting!: Promise<void>;
  act(() => {
    formatting = result.current.formatCode();
  });
  expect(result.current.formatting).toBe(true);

  source.subject = "echo second";
  await act(async () => {
    finishFormatting("echo first\n");
    await formatting;
  });

  expect(form.setFieldValue).not.toHaveBeenCalled();
  expect(onFormatted).not.toHaveBeenCalled();
  expect(onError).not.toHaveBeenCalled();
  expect(result.current.formatting).toBe(false);
});
