export const timeZone = "Asia/Kolkata";
const localFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function indiaInput(date?: Date) {
  if (!date) return "";
  const parts = Object.fromEntries(localFormat.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function formatIndia(date?: Date) {
  return date ? `${localFormat.format(date)} IST` : "—";
}
