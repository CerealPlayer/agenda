import { Trash2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  useCreateCalendarEvent,
  useDeleteCalendarEvent,
  useUpdateCalendarEvent,
} from "~/hooks/use-calendar-events";
import type { CalendarEventRow, StreamRow } from "~/lib/database.types";
import {
  getLocalToday,
  normalizeTimeHHMM,
  validateEventTimes,
} from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";

interface EventModalProps {
  open: boolean;
  onClose: () => void;
  streams: StreamRow[];
  event?: CalendarEventRow | null;
  defaultDate?: string;
  defaultStreamId?: string | null;
}

export function EventModal({
  open,
  onClose,
  streams,
  event,
  defaultDate,
  defaultStreamId = null,
}: EventModalProps) {
  const { isOnline, offlineWriteMessage } = useOnlineStatus();
  const createEvent = useCreateCalendarEvent();
  const updateEvent = useUpdateCalendarEvent();
  const deleteEvent = useDeleteCalendarEvent();

  const isEditing = Boolean(event);
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState(getLocalToday());
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("");
  const [streamId, setStreamId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(event?.title ?? "");
    setEventDate(event?.event_date ?? defaultDate ?? getLocalToday());
    setAllDay(event ? event.all_day : true);
    setStartTime(normalizeTimeHHMM(event?.start_time) ?? "09:00");
    setEndTime(normalizeTimeHHMM(event?.end_time) ?? "");
    setStreamId(event?.stream_id ?? defaultStreamId ?? "");
    setNotes(event?.notes ?? "");
    setError(null);
    setConfirmDelete(false);
  }, [open, event, defaultDate, defaultStreamId]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isPending =
    createEvent.isPending || updateEvent.isPending || deleteEvent.isPending;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isOnline) {
      setError(offlineWriteMessage);
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Event title is required.");
      return;
    }
    if (!eventDate) {
      setError("Please select a date.");
      return;
    }

    const timeError = validateEventTimes(allDay, startTime, endTime);
    if (timeError) {
      setError(timeError);
      return;
    }

    const payload = {
      title: trimmedTitle,
      event_date: eventDate,
      all_day: allDay,
      start_time: allDay ? null : startTime,
      end_time: allDay ? null : endTime.trim() || null,
      stream_id: streamId || null,
      notes: notes.trim() || null,
    };

    try {
      if (event) {
        await updateEvent.mutateAsync({ id: event.id, ...payload });
      } else {
        await createEvent.mutateAsync(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save event.");
    }
  }

  async function handleDelete() {
    if (!event) return;
    setError(null);
    if (!isOnline) {
      setError(offlineWriteMessage);
      return;
    }
    try {
      await deleteEvent.mutateAsync(event.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete event.");
    }
  }

  const availableStreams = streams.filter(
    (s) => s.status === "active" || s.id === streamId,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div
        className="w-full max-w-md rounded-t-2xl border border-border-warm bg-surface p-5 shadow-xl sm:rounded-2xl sm:p-6 pb-safe max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="event-modal-title" className="text-lg font-semibold text-ink">
            {isEditing ? "Edit event" : "New calendar event"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="event-title" className="mb-1.5 block text-sm font-medium text-ink">
              Title
            </label>
            <input
              id="event-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Dentist appointment, Demo deadline"
              autoFocus
              className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="event-date" className="mb-1.5 block text-sm font-medium text-ink">
                Date
              </label>
              <input
                id="event-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div className="flex items-end">
              <label className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border-warm bg-canvas/50 px-3 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="h-4 w-4 rounded accent-accent"
                />
                <span>All day</span>
              </label>
            </div>
          </div>

          {!allDay && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="event-start" className="mb-1.5 block text-sm font-medium text-ink">
                  Start time
                </label>
                <input
                  id="event-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="event-end" className="mb-1.5 block text-sm font-medium text-ink">
                  End <span className="font-normal text-ink-muted">(optional)</span>
                </label>
                <input
                  id="event-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="event-stream" className="mb-1.5 block text-sm font-medium text-ink">
              Project / Activity <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <select
              id="event-stream"
              value={streamId}
              onChange={(e) => setStreamId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="">None</option>
              {availableStreams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.kind})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="event-notes" className="mb-1.5 block text-sm font-medium text-ink">
              Notes <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <textarea
              id="event-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Location, link, or reminder details"
              className="w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}

          {!isOnline && !error && (
            <p className="rounded-xl border border-amber-200 bg-carry-bg px-3 py-2 text-xs text-carry-ink">
              {offlineWriteMessage}
            </p>
          )}

          {isEditing && confirmDelete && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <p className="font-medium">Delete "{event?.title}"?</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={!isOnline || isPending}
                  onClick={() => void handleDelete()}
                  className="min-h-[40px] rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[40px] rounded-lg border border-rose-200 bg-white px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {isEditing && !confirmDelete ? (
              <button
                type="button"
                disabled={!isOnline || isPending}
                onClick={() => setConfirmDelete(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-border-warm px-4 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isOnline || isPending}
                className="min-h-[44px] rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
              >
                {isPending ? "Saving..." : isEditing ? "Save changes" : "Add event"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
