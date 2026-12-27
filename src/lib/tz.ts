/** Lệch giờ Đức so với UTC theo quy ước Date.getTimezoneOffset() (giờ đông: -60, giờ hè: -120) — người học ở Đức */
export function berlinOffset(now = new Date()): number {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    timeZoneName: "shortOffset",
  })
    .formatToParts(now)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = name?.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return 0;
  const mins = Number(m[2]) * 60 + Number(m[3] ?? 0);
  return m[1] === "+" ? -mins : mins;
}

/** Hôm nay theo giờ Đức, dạng YYYY-MM-DD */
export const todayBerlin = (now = new Date()): string => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(now);
