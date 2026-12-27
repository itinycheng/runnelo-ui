/** Display a timestamp in the card's time zone. Backend wall times have no offset. */
export function formatCardDateTime(value: string, timeZone: string): string {
  const date = new Date(value.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return "—";
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${String(values["year"])}-${String(values["month"])}-${String(values["day"])} ${String(values["hour"])}:${String(values["minute"])}:${String(values["second"])}`;
  } catch {
    return "—";
  }
}
