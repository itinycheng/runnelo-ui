export interface PickerIdentity {
  id: number;
  name: string;
}

export function hasPickerIdentity(option: unknown): option is PickerIdentity {
  return (
    option != null &&
    typeof option === "object" &&
    "id" in option &&
    typeof option.id === "number" &&
    Number.isFinite(option.id) &&
    "name" in option &&
    typeof option.name === "string"
  );
}

export function isPickerList(data: unknown): data is PickerIdentity[] {
  return Array.isArray(data) && data.every(hasPickerIdentity);
}
