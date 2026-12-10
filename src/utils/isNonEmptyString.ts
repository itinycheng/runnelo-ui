declare const nonEmpty: unique symbol;

type NonEmptyString = string & { readonly [nonEmpty]: true };

export function isNonEmptyString(value: string | null | undefined): value is NonEmptyString {
  return typeof value === "string" && value.length > 0;
}
