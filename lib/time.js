/* Time-zone helpers. Pure, shared by browser and server. */
export const DEFAULT_ZONE = "Asia/Karachi";
export const ZONES = [
  "Asia/Karachi", "Australia/Melbourne", "Australia/Sydney", "Australia/Brisbane", "Australia/Adelaide", "Australia/Perth", "Pacific/Auckland",
  "Europe/London", "Europe/Berlin", "America/Toronto", "America/Edmonton", "America/Vancouver", "America/New_York", "America/Chicago", "America/Los_Angeles",
  "Asia/Dubai", "Asia/Riyadh", "Asia/Qatar", "Asia/Singapore",
];

export function validZone(tz) {
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
}

/* Milliseconds the zone is ahead of UTC at that instant. */
function offset(ms, tz) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(ms)).map((x) => [x.type, x.value])
  );
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 60000) * 60000;
}

/* Wall-clock date and time in a zone -> UTC ISO string. The second pass corrects times close to a daylight-saving change. */
export function zonedToUtc(dateStr, timeStr, tz) {
  const wall = new Date(`${dateStr}T${timeStr}:00Z`).getTime();
  const first = wall - offset(wall, tz);
  return new Date(wall - offset(first, tz)).toISOString();
}

/* UTC instant -> { date: "2026-01-31", time: "18:00" } in a zone, for form fields. */
export function utcToZoned(d, tz) {
  const ms = new Date(d).getTime();
  const iso = new Date(ms + offset(ms, tz)).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export const inZone = (d, tz = DEFAULT_ZONE) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(d));
