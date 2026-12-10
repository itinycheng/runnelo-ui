import { assert } from "vitest";

export function requireDefined<T>(value: T): NonNullable<T> {
  assert.exists(value);
  return value;
}
