const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatCivilDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

export function parseCivilDate(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const [year, month, day] = dateStr.split("-").map(Number);
  return { year, month, day };
}

export function getLocalToday(now: Date = new Date()): string {
  return formatCivilDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addCivilDays(dateStr: string, days: number): string {
  const { year, month, day } = parseCivilDate(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return formatCivilDate(
    utc.getUTCFullYear(),
    utc.getUTCMonth() + 1,
    utc.getUTCDate(),
  );
}

export function formatShortCivilDate(
  dateStr: string,
  options: { includeYear?: boolean } = {},
): string {
  const { year, month, day } = parseCivilDate(dateStr);
  const weekday = SHORT_WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const monthLabel = SHORT_MONTHS[month - 1];
  return options.includeYear
    ? `${weekday}, ${monthLabel} ${day}, ${year}`
    : `${weekday}, ${monthLabel} ${day}`;
}

export function formatMonthHeading(year: number, month: number): string {
  return `${FULL_MONTHS[month - 1]} ${year}`;
}

export function stepMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return {
    year: Math.floor(total / 12),
    month: (((total % 12) + 12) % 12) + 1,
  };
}
