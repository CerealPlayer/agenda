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

export interface CivilDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export interface SortableCalendarEvent {
  event_date: string;
  all_day: boolean;
  start_time: string | null;
}

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Formats integer civil date components to YYYY-MM-DD without UTC conversion.
 */
export function formatCivilDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Parses a civil YYYY-MM-DD string into integer components.
 */
export function parseCivilDate(dateStr: string): CivilDateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid civil date string: "${dateStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new Error(`Out-of-range civil date string: "${dateStr}"`);
  }
  return { year, month, day };
}

/**
 * Returns the caller's local civil date as YYYY-MM-DD.
 */
export function getLocalToday(now: Date = new Date()): string {
  return formatCivilDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Extracts a local civil YYYY-MM-DD string from an ISO timestamp.
 */
export function timestampToLocalCivilDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  return formatCivilDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function toUtcDayNumber(dateStr: string): number {
  const { year, month, day } = parseCivilDate(dateStr);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/**
 * Adds a signed integer number of civil days safely across DST and leap years.
 */
export function addCivilDays(dateStr: string, days: number): string {
  const { year, month, day } = parseCivilDate(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return formatCivilDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

/**
 * Returns (toDate - fromDate) in whole civil days.
 */
export function diffCivilDays(fromDate: string, toDate: string): number {
  return toUtcDayNumber(toDate) - toUtcDayNumber(fromDate);
}

/**
 * Returns weekday index (0 = Sunday .. 6 = Saturday) for a civil date.
 */
export function getCivilWeekday(dateStr: string): number {
  const { year, month, day } = parseCivilDate(dateStr);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/**
 * Formats a civil date like "Fri, Dec 25" or with year "Fri, Dec 25, 2026".
 */
export function formatShortCivilDate(
  dateStr: string,
  options: { includeYear?: boolean } = {},
): string {
  const { year, month, day } = parseCivilDate(dateStr);
  const weekday = SHORT_WEEKDAYS[getCivilWeekday(dateStr)];
  const monthLabel = SHORT_MONTHS[month - 1];
  return options.includeYear
    ? `${weekday}, ${monthLabel} ${day}, ${year}`
    : `${weekday}, ${monthLabel} ${day}`;
}

export function formatMonthHeading(year: number, month: number): string {
  return `${FULL_MONTHS[month - 1]} ${year}`;
}

/**
 * Formats a pending handoff item's origin date relative to local today.
 * Example: "Added today" or "From Fri, Dec 25 (4 days ago)".
 */
export function formatOriginDateLabel(originDate: string, today: string): string {
  const elapsed = diffCivilDays(originDate, today);
  if (elapsed <= 0) {
    return "Added today";
  }
  const shortDate = formatShortCivilDate(originDate);
  const unit = elapsed === 1 ? "day" : "days";
  return `From ${shortDate} (${elapsed} ${unit} ago)`;
}

export function formatRelativeDayLabel(dateStr: string, today: string): string {
  const delta = diffCivilDays(today, dateStr);
  if (delta === 0) return "Today";
  if (delta === 1) return "Tomorrow";
  if (delta === -1) return "Yesterday";
  return formatShortCivilDate(dateStr);
}

export interface MonthGridCell {
  date: string;
  day: number;
  inCurrentMonth: boolean;
}

/**
 * Builds a 42-cell (6x7) Sunday-first calendar grid for a civil (year, month 1-12).
 */
export function getMonthGridDays(year: number, month: number): MonthGridCell[] {
  const firstDayStr = formatCivilDate(year, month, 1);
  const startOffset = getCivilWeekday(firstDayStr);
  const gridStart = addCivilDays(firstDayStr, -startOffset);
  const cells: MonthGridCell[] = [];

  for (let i = 0; i < 42; i++) {
    const date = addCivilDays(gridStart, i);
    const parts = parseCivilDate(date);
    cells.push({
      date,
      day: parts.day,
      inCurrentMonth: parts.year === year && parts.month === month,
    });
  }

  return cells;
}

export function getMonthBounds(year: number, month: number): {
  startDate: string;
  endDate: string;
} {
  const grid = getMonthGridDays(year, month);
  return {
    startDate: grid[0].date,
    endDate: grid[grid.length - 1].date,
  };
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

/**
 * Normalizes a Postgres TIME value ("09:30:00" or "09:30") to "HH:MM".
 */
export function normalizeTimeHHMM(timeStr: string | null | undefined): string | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  if (!trimmed) return null;
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (!match) return null;
  return `${match[1]}:${match[2]}`;
}

export function formatTimeRange(
  allDay: boolean,
  startTime: string | null,
  endTime: string | null,
): string {
  if (allDay) return "All day";
  const start = normalizeTimeHHMM(startTime);
  const end = normalizeTimeHHMM(endTime);
  if (!start) return "Timed";
  return end ? `${start} - ${end}` : start;
}

export function validateEventTimes(
  allDay: boolean,
  startTime: string | null | undefined,
  endTime: string | null | undefined,
): string | null {
  if (allDay) return null;
  const start = normalizeTimeHHMM(startTime);
  const end = normalizeTimeHHMM(endTime);
  if (!start) {
    return "Please enter a start time for a timed event.";
  }
  if ((endTime ?? "").trim() && !end) {
    return "Please enter a valid end time (HH:MM).";
  }
  if (end && end < start) {
    return "End time cannot be earlier than start time.";
  }
  return null;
}

/**
 * Sorts calendar events by:
 * 1. event_date ASC
 * 2. all_day DESC (all-day events first)
 * 3. start_time ASC NULLS LAST
 */
export function compareCalendarEvents(
  a: SortableCalendarEvent,
  b: SortableCalendarEvent,
): number {
  if (a.event_date !== b.event_date) {
    return a.event_date < b.event_date ? -1 : 1;
  }
  if (a.all_day !== b.all_day) {
    return a.all_day ? -1 : 1;
  }
  const startA = normalizeTimeHHMM(a.start_time);
  const startB = normalizeTimeHHMM(b.start_time);
  if (startA === startB) return 0;
  if (startA === null) return 1;
  if (startB === null) return -1;
  return startA < startB ? -1 : 1;
}
