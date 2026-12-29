import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { EventModal } from "~/components/event-modal";
import { StreamBadge } from "~/components/stream-badge";
import { useEventsInRange, useUpcomingEvents } from "~/hooks/use-calendar-events";
import { useStreamMap } from "~/hooks/use-streams";
import type { CalendarEventRow } from "~/lib/database.types";
import {
  formatMonthHeading,
  formatRelativeDayLabel,
  formatShortCivilDate,
  formatTimeRange,
  getLocalToday,
  getMonthBounds,
  getMonthGridDays,
  parseCivilDate,
  stepMonth,
} from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function meta() {
  return [{ title: "Calendar — Agenda" }];
}

export default function CalendarRoute() {
  const today = getLocalToday();
  const todayParts = parseCivilDate(today);
  const { isOnline } = useOnlineStatus();
  const { streams, streamById } = useStreamMap();

  const [viewYear, setViewYear] = useState(todayParts.year);
  const [viewMonth, setViewMonth] = useState(todayParts.month);
  const [selectedDate, setSelectedDate] = useState(today);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventRow | null>(null);

  const { startDate, endDate } = useMemo(
    () => getMonthBounds(viewYear, viewMonth),
    [viewYear, viewMonth],
  );
  const gridCells = useMemo(
    () => getMonthGridDays(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const monthEventsQuery = useEventsInRange(startDate, endDate);
  const upcomingQuery = useUpcomingEvents(today);

  const monthEvents = monthEventsQuery.data ?? [];
  const upcomingEvents = upcomingQuery.data ?? [];

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventRow[]>();
    for (const event of monthEvents) {
      const list = map.get(event.event_date);
      if (list) {
        list.push(event);
      } else {
        map.set(event.event_date, [event]);
      }
    }
    return map;
  }, [monthEvents]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];

  function handleStepMonth(delta: number) {
    const next = stepMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
  }

  function handleJumpToday() {
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
    setSelectedDate(today);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Calendar
          </h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            One-off future events and deadlines using timezone-safe civil dates.
          </p>
        </div>

        <button
          type="button"
          disabled={!isOnline}
          onClick={() => {
            setEditingEvent(null);
            setModalOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-white shadow-sm hover:bg-accent-hover disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Event</span>
        </button>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        {/* Month Grid */}
        <section className="rounded-2xl border border-border-warm bg-surface p-3 shadow-xs sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink sm:text-lg">
              {formatMonthHeading(viewYear, viewMonth)}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleJumpToday}
                className="min-h-[38px] rounded-lg border border-border-warm px-3 text-xs font-medium text-ink hover:bg-canvas"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                aria-label="Previous Month"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-warm text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                aria-label="Next Month"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-warm text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-ink-muted pb-2">
            {WEEKDAY_HEADERS.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Month grid">
            {gridCells.map((cell) => {
              const dayEvents = eventsByDate.get(cell.date) ?? [];
              const isToday = cell.date === today;
              const isSelected = cell.date === selectedDate;
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => setSelectedDate(cell.date)}
                  aria-label={`${formatShortCivilDate(cell.date, { includeYear: true })}${dayEvents.length ? `, ${dayEvents.length} event${dayEvents.length > 1 ? "s" : ""}` : ""}`}
                  aria-pressed={isSelected}
                  className={`flex min-h-[54px] flex-col items-center justify-between rounded-xl border p-1.5 transition-colors sm:min-h-[68px] ${
                    isSelected
                      ? "border-accent bg-accent-soft/70"
                      : isToday
                        ? "border-accent/40 bg-canvas"
                        : "border-transparent hover:bg-canvas"
                  } ${cell.inCurrentMonth ? "text-ink" : "text-ink-muted/45"}`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                      isToday
                        ? "bg-accent text-white"
                        : isSelected
                          ? "font-semibold text-accent"
                          : ""
                    }`}
                  >
                    {cell.day}
                  </span>

                  <div className="flex min-h-[10px] flex-wrap items-center justify-center gap-0.5">
                    {dayEvents.slice(0, 4).map((event) => {
                      const color = event.stream_id
                        ? streamById.get(event.stream_id)?.color ?? "#4338CA"
                        : "#4338CA";
                      return (
                        <span
                          key={event.id}
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: color }}
                          aria-hidden="true"
                        />
                      );
                    })}
                    {dayEvents.length > 4 && (
                      <span className="text-[9px] leading-none text-ink-muted">
                        +
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day + Upcoming Agenda */}
        <div className="space-y-6">
          <section
            data-testid="selected-day-events"
            className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-accent">
                  {formatRelativeDayLabel(selectedDate, today)}
                </p>
                <h2 className="text-base font-semibold text-ink">
                  {formatShortCivilDate(selectedDate, { includeYear: true })}
                </h2>
              </div>
              <button
                type="button"
                disabled={!isOnline}
                onClick={() => {
                  setEditingEvent(null);
                  setModalOpen(true);
                }}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-accent-soft px-3 text-xs font-medium text-accent hover:bg-accent hover:text-white transition-colors disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {monthEventsQuery.isLoading ? (
              <p className="text-sm text-ink-muted">Loading events...</p>
            ) : selectedDayEvents.length === 0 ? (
              <p className="py-2 text-sm text-ink-muted">
                No events scheduled on this day.
              </p>
            ) : (
              <ul className="space-y-2">
                {selectedDayEvents.map((event) => {
                  const linked = event.stream_id
                    ? streamById.get(event.stream_id)
                    : null;
                  return (
                    <li key={event.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(event);
                          setModalOpen(true);
                        }}
                        className="w-full rounded-xl border border-border-warm bg-canvas/50 p-3 text-left transition-colors hover:bg-canvas"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-medium text-ink">
                            {event.title}
                          </span>
                          <span className="shrink-0 text-[11px] font-medium text-ink-muted">
                            {formatTimeRange(
                              event.all_day,
                              event.start_time,
                              event.end_time,
                            )}
                          </span>
                        </div>
                        {event.notes && (
                          <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                            {event.notes}
                          </p>
                        )}
                        {linked && (
                          <div className="mt-2">
                            <StreamBadge stream={linked} linkable={false} />
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            data-testid="upcoming-agenda"
            className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs space-y-3"
          >
            <h2 className="text-sm font-semibold text-ink">Upcoming Agenda</h2>
            {upcomingQuery.isLoading ? (
              <p className="text-xs text-ink-muted">Loading agenda...</p>
            ) : upcomingEvents.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No future events yet. Add upcoming dates to keep them on your radar.
              </p>
            ) : (
              <ul className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {upcomingEvents.map((event) => {
                  const linked = event.stream_id
                    ? streamById.get(event.stream_id)
                    : null;
                  return (
                    <li key={event.id}>
                      <button
                        type="button"
                        onClick={() => {
                          const parts = parseCivilDate(event.event_date);
                          setViewYear(parts.year);
                          setViewMonth(parts.month);
                          setSelectedDate(event.event_date);
                          setEditingEvent(event);
                          setModalOpen(true);
                        }}
                        className="w-full rounded-xl border border-border-warm/80 bg-canvas/40 p-2.5 text-left hover:bg-canvas"
                      >
                        <div className="flex items-baseline justify-between gap-2 text-[11px] font-medium text-ink-muted">
                          <span>
                            {formatRelativeDayLabel(event.event_date, today)} ·{" "}
                            {formatShortCivilDate(event.event_date)}
                          </span>
                          <span>
                            {formatTimeRange(
                              event.all_day,
                              event.start_time,
                              event.end_time,
                            )}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm font-medium text-ink">
                          {event.title}
                        </p>
                        {linked && (
                          <div className="mt-1">
                            <StreamBadge stream={linked} linkable={false} />
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <EventModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        streams={streams}
        event={editingEvent}
        defaultDate={selectedDate}
      />
    </div>
  );
}
