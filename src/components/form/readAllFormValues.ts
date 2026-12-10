import type { FormInstance } from "antd";

/** Include unmounted fields. Ant Design only types the overload for mounted fields. */
export function readAllFormValues<T>(form: FormInstance<T>): T {
  const values: unknown = form.getFieldsValue(true);
  return values as T;
}
