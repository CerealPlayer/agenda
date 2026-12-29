import {
  BookOpen,
  Calendar,
  CheckSquare,
  Lightbulb,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useCreateCalendarEvent } from "~/hooks/use-calendar-events";
import { useCreateDiaryEntry } from "~/hooks/use-diary";
import { useCreateHandoff } from "~/hooks/use-handoffs";
import { useCreateIdea } from "~/hooks/use-ideas";
import type { StreamRow } from "~/lib/database.types";
import { getLocalToday, validateEventTimes } from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";

export type CaptureMode = "idea" | "handoff" | "diary" | "event";

interface QuickCaptureProps {
  open: boolean;
  onClose: () => void;
  streams: StreamRow[];
  initialMode?: CaptureMode;
  defaultStreamId?: string | null;
}

const MODE_TABS: Array<{
  id: CaptureMode;
  label: string;
  icon: typeof Lightbulb;
}> = [
  { id: "idea", label: "Idea", icon: Lightbulb },
  { id: "handoff", label: "Pending", icon: CheckSquare },
  { id: "diary", label: "Diary", icon: BookOpen },
  { id: "event", label: "Event", icon: Calendar },
];

export function QuickCapture({
  open,
  onClose,
  streams,
  initialMode = "idea",
  defaultStreamId = null,
}: QuickCaptureProps) {
  const { isOnline, offlineWriteMessage } = useOnlineStatus();
  const createIdea = useCreateIdea();
  const createHandoff = useCreateHandoff();
  const createDiary = useCreateDiaryEntry();
  const createEvent = useCreateCalendarEvent();

  const [mode, setMode] = useState<CaptureMode>(initialMode);
  const [text, setText] = useState("");
  const [streamId, setStreamId] = useState<string>("");
  const [eventDate, setEventDate] = useState(getLocalToday());
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("");
  const [eventNotes, setEventNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const primaryInputRef = useRef<HTMLTextAreaElement | null>(null);
  const eventTitleRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setText("");
    setStreamId(defaultStreamId ?? "");
    setEventDate(getLocalToday());
    setAllDay(true);
    setStartTime("09:00");
    setEndTime("");
    setEventNotes("");
    setError(null);
  }, [open, initialMode, defaultStreamId]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      if (mode === "event") {
        eventTitleRef.current?.focus();
      } else {
        primaryInputRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isPending =
    createIdea.isPending ||
    createHandoff.isPending ||
    createDiary.isPending ||
    createEvent.isPending;

  const activeStreams = streams.filter(
    (s) => s.status === "active" || s.id === streamId,
  );

  async function submitCapture() {
    setError(null);
    if (!isOnline) {
      setError(offlineWriteMessage);
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) {
      setError(
        mode === "event"
          ? "Please enter an event title."
          : "Please enter something to capture.",
      );
      return;
    }

    try {
      if (mode === "idea") {
        await createIdea.mutateAsync({
          content: trimmed,
          stream_id: streamId || null,
        });
      } else if (mode === "handoff") {
        await createHandoff.mutateAsync({
          content: trimmed,
          stream_id: streamId || null,
          origin_date: getLocalToday(),
        });
      } else if (mode === "diary") {
        await createDiary.mutateAsync({
          content: trimmed,
          entry_date: getLocalToday(),
          stream_id: streamId || null,
        });
      } else {
        const timeError = validateEventTimes(allDay, startTime, endTime);
        if (timeError) {
          setError(timeError);
          return;
        }
        await createEvent.mutateAsync({
          title: trimmed,
          event_date: eventDate,
          all_day: allDay,
          start_time: allDay ? null : startTime,
          end_time: allDay ? null : endTime.trim() || null,
          stream_id: streamId || null,
          notes: eventNotes.trim() || null,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save item.");
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitCapture();
  }

  const placeholderByMode: Record<CaptureMode, string> = {
    idea: "Jot down a mid-day idea... (assign a project below or keep in General Inbox)",
    handoff: "What do you want to check or pick up next?",
    diary: "Log a note or update for today (Markdown supported)...",
    event: "Event title",
  };

  const submitLabelByMode: Record<CaptureMode, string> = {
    idea: "Save idea",
    handoff: "Add pending",
    diary: "Add diary note",
    event: "Add event",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Capture"
    >
      <div
        className="w-full max-w-lg rounded-t-2xl border border-border-warm bg-surface p-4 shadow-xl sm:rounded-2xl sm:p-6 pb-safe max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Quick Capture</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Capture"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className="mb-4 grid grid-cols-4 gap-1.5 rounded-xl bg-canvas p-1"
          role="tablist"
          aria-label="Capture mode"
        >
          {MODE_TABS.map(({ id, label, icon: Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMode(id);
                  setError(null);
                }}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? "bg-surface text-accent shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "event" ? (
            <>
              <input
                ref={eventTitleRef}
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={placeholderByMode.event}
                className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  aria-label="Event date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-canvas/50 px-3 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={allDay}
                    onChange={(e) => setAllDay(e.target.checked)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span>All day</span>
                </label>
              </div>
              {!allDay && (
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="time"
                    aria-label="Start time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                  <input
                    type="time"
                    aria-label="End time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>
              )}
              <textarea
                value={eventNotes}
                onChange={(e) => setEventNotes(e.target.value)}
                rows={2}
                placeholder="Optional notes"
                className="w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </>
          ) : (
            <textarea
              ref={primaryInputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void submitCapture();
                }
              }}
              rows={mode === "diary" ? 4 : 3}
              placeholder={placeholderByMode[mode]}
              className="w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          )}

          <div>
            <label
              htmlFor="quick-capture-stream"
              className="mb-1 block text-xs font-medium text-ink-muted"
            >
              Link to project / activity
            </label>
            <select
              id="quick-capture-stream"
              value={streamId}
              onChange={(e) => setStreamId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="">
                {mode === "idea" ? "General Inbox (unassigned)" : "None"}
              </option>
              {activeStreams.map((stream) => (
                <option key={stream.id} value={stream.id}>
                  {stream.name} ({stream.kind})
                </option>
              ))}
            </select>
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

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="hidden text-xs text-ink-muted sm:inline">
              Ctrl/Cmd + Enter to save
            </span>
            <div className="ml-auto flex items-center gap-2">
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
                {isPending ? "Saving..." : submitLabelByMode[mode]}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
