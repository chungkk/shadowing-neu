/** Lời chào theo giờ (0–23) */
export function greetingAt(hour: number): string {
  if (hour >= 5 && hour < 11) return "Chào buổi sáng";
  if (hour >= 11 && hour < 13) return "Chào buổi trưa";
  if (hour >= 13 && hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

const TZ = "Europe/Berlin";
const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" });
const viWeekday = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, weekday: "long" });
const viDate = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, day: "numeric", month: "numeric", year: "numeric" });
const deDate = new Intl.DateTimeFormat("de-DE", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });

/** Lời chào và ngày hôm nay theo giờ Đức: vi "Thứ Hai, 28/12/2026" · de "Montag, 28. Dezember" */
export function todayGreeting(now = new Date()) {
  return {
    hello: greetingAt(Number(hourFmt.format(now))),
    vi: `${viWeekday.format(now)}, ${viDate.format(now)}`,
    de: deDate.format(now),
  };
}
