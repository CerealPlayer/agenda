import { describe, expect, it } from "vitest";
import {
  addCivilDays,
  compareCalendarEvents,
  diffCivilDays,
  formatOriginDateLabel,
  formatShortCivilDate,
  formatTimeRange,
  getLocalToday,
  getMonthGridDays,
  parseCivilDate,
  stepMonth,
  validateEventTimes,
} from "./dates";

describe("civil date utilities", () => {
  it("formats local today without using UTC slice", () => {
    const localLateNight = new Date(2026, 11, 28, 23, 55, 0);
    expect(getLocalToday(localLateNight)).toBe("2026-12-28");
  });

  it("parses valid civil dates and rejects invalid ones", () => {
    expect(parseCivilDate("2027-01-15")).toEqual({ year: 2027, month: 1, day: 15 });
    expect(() => parseCivilDate("2027-02-29")).toThrow();
    expect(() => parseCivilDate("2027-13-01")).toThrow();
    expect(() => parseCivilDate("not-a-date")).toThrow();
  });

  it("handles DST boundaries and leap years cleanly", () => {
    expect(addCivilDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(addCivilDays("2026-10-31", 2)).toBe("2026-11-02");
    expect(addCivilDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addCivilDays("2028-02-29", 1)).toBe("2028-03-01");
    expect(diffCivilDays("2026-12-25", "2026-12-29")).toBe(4);
    expect(diffCivilDays("2026-03-07", "2026-03-09")).toBe(2);
    expect(diffCivilDays("2026-10-31", "2026-11-02")).toBe(2);
  });

  it("formats gap-proof origin date labels", () => {
    expect(formatOriginDateLabel("2026-12-28", "2026-12-28")).toBe("Added today");
    expect(formatOriginDateLabel("2026-12-27", "2026-12-28")).toBe(
      "From Sun, Dec 27 (1 day ago)",
    );
    expect(formatOriginDateLabel("2026-12-25", "2026-12-29")).toBe(
      "From Fri, Dec 25 (4 days ago)",
    );
  });

  it("formats short civil dates stably for 2027-01-15", () => {
    expect(formatShortCivilDate("2027-01-15")).toBe("Fri, Jan 15");
    expect(formatShortCivilDate("2027-01-15", { includeYear: true })).toBe(
      "Fri, Jan 15, 2027",
    );
  });

  it("builds a 42-cell Sunday-first month grid with leading and trailing dates", () => {
    const grid = getMonthGridDays(2027, 1); // Jan 1, 2027 is Friday
    expect(grid).toHaveLength(42);
    expect(grid[0]).toEqual({ date: "2026-12-27", day: 27, inCurrentMonth: false });
    expect(grid[5]).toEqual({ date: "2027-01-01", day: 1, inCurrentMonth: true });
    expect(grid[35]).toEqual({ date: "2027-01-31", day: 31, inCurrentMonth: true });
    expect(grid[41]).toEqual({ date: "2027-02-06", day: 6, inCurrentMonth: false });
  });

  it("steps across year boundaries", () => {
    expect(stepMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(stepMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
  });

  it("sorts same-day events with all-day first, then chronological start_time", () => {
    const events = [
      { event_date: "2027-01-15", all_day: false, start_time: "14:30:00" },
      { event_date: "2027-01-15", all_day: true, start_time: null },
      { event_date: "2027-01-15", all_day: false, start_time: "09:00:00" },
      { event_date: "2027-01-14", all_day: false, start_time: "22:00:00" },
    ];
    events.sort(compareCalendarEvents);
    expect(events).toEqual([
      { event_date: "2027-01-14", all_day: false, start_time: "22:00:00" },
      { event_date: "2027-01-15", all_day: true, start_time: null },
      { event_date: "2027-01-15", all_day: false, start_time: "09:00:00" },
      { event_date: "2027-01-15", all_day: false, start_time: "14:30:00" },
    ]);
  });

  it("validates and formats event times", () => {
    expect(validateEventTimes(true, null, null)).toBeNull();
    expect(validateEventTimes(false, "", "")).toMatch(/start time/i);
    expect(validateEventTimes(false, "14:00", "13:30")).toMatch(/earlier/i);
    expect(validateEventTimes(false, "09:00", "10:15")).toBeNull();
    expect(formatTimeRange(true, null, null)).toBe("All day");
    expect(formatTimeRange(false, "09:00:00", null)).toBe("09:00");
    expect(formatTimeRange(false, "09:00:00", "10:15:00")).toBe("09:00 - 10:15");
  });
});
