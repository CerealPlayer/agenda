import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Moon,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { MarkdownContent } from "~/components/markdown-content";
import { StreamBadge } from "~/components/stream-badge";
import { useUpcomingEventsWindow } from "~/hooks/use-calendar-events";
import {
  useCreateDiaryEntry,
  useDeleteDiaryEntry,
  useDiaryEntriesByDate,
  useUpdateDiaryEntry,
} from "~/hooks/use-diary";
import {
  useCompleteHandoff,
  useCompletedHandoffsByDate,
  useCreateHandoff,
  useDismissHandoff,
  useOpenHandoffs,
  useReorderHandoff,
  useUpdateHandoff,
} from "~/hooks/use-handoffs";
import { useStreamMap } from "~/hooks/use-streams";
import type { DiaryEntryRow, HandoffItemRow } from "~/lib/database.types";
import {
  addCivilDays,
  formatOriginDateLabel,
  formatRelativeDayLabel,
  formatShortCivilDate,
  formatTimeRange,
  getLocalToday,
} from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";

export function meta() {
  return [{ title: "Today — Agenda" }];
}

interface WrapUpDraftItem {
  id: string;
  content: string;
  stream_id: string;
}

export default function TodayRoute() {
  const today = getLocalToday();
  const [selectedDate, setSelectedDate] = useState(today);
  const isViewingToday = selectedDate === today;

  const { isOnline, offlineWriteMessage } = useOnlineStatus();
  const { streams, streamById } = useStreamMap();
  const activeStreams = streams.filter((s) => s.status === "active");

  const openHandoffsQuery = useOpenHandoffs();
  const completedQuery = useCompletedHandoffsByDate(selectedDate);
  const diaryQuery = useDiaryEntriesByDate(selectedDate);
  const upcomingEnd = addCivilDays(today, 7);
  const upcomingQuery = useUpcomingEventsWindow(today, upcomingEnd);

  const createHandoff = useCreateHandoff();
  const updateHandoff = useUpdateHandoff();
  const completeHandoff = useCompleteHandoff();
  const dismissHandoff = useDismissHandoff();
  const reorderHandoff = useReorderHandoff();

  const createDiary = useCreateDiaryEntry();
  const updateDiary = useUpdateDiaryEntry();
  const deleteDiary = useDeleteDiaryEntry();

  // Inline states
  const [newHandoffText, setNewHandoffText] = useState("");
  const [newHandoffStream, setNewHandoffStream] = useState("");
  const [editingHandoffId, setEditingHandoffId] = useState<string | null>(null);
  const [editHandoffText, setEditHandoffText] = useState("");
  const [editHandoffStream, setEditHandoffStream] = useState("");

  const [newDiaryText, setNewDiaryText] = useState("");
  const [newDiaryStream, setNewDiaryStream] = useState("");
  const [editingDiaryId, setEditingDiaryId] = useState<string | null>(null);
  const [editDiaryText, setEditDiaryText] = useState("");
  const [editDiaryStream, setEditDiaryStream] = useState("");
  const [confirmDeleteDiaryId, setConfirmDeleteDiaryId] = useState<string | null>(null);

  // Wrap-Up panel
  const [wrapUpOpen, setWrapUpOpen] = useState(false);
  const [wrapUpNote, setWrapUpNote] = useState("");
  const [wrapUpStream, setWrapUpStream] = useState("");
  const [wrapUpItems, setWrapUpItems] = useState<WrapUpDraftItem[]>([
    { id: "w1", content: "", stream_id: "" },
  ]);
  const [wrapUpSaving, setWrapUpSaving] = useState(false);

  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const openHandoffs = openHandoffsQuery.data ?? [];
  const completedItems = completedQuery.data ?? [];
  const diaryEntries = diaryQuery.data ?? [];
  const upcomingEvents = upcomingQuery.data ?? [];

  async function handleAddHandoff(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!isOnline) {
      setFeedback({ kind: "error", message: offlineWriteMessage });
      return;
    }
    if (!newHandoffText.trim()) return;
    try {
      await createHandoff.mutateAsync({
        content: newHandoffText,
        stream_id: newHandoffStream || null,
        origin_date: today,
      });
      setNewHandoffText("");
      setNewHandoffStream("");
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to add pending item.",
      });
    }
  }

  async function handleSaveHandoffEdit(item: HandoffItemRow) {
    setFeedback(null);
    try {
      await updateHandoff.mutateAsync({
        id: item.id,
        content: editHandoffText,
        stream_id: editHandoffStream || null,
      });
      setEditingHandoffId(null);
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to update pending item.",
      });
    }
  }

  function handleComplete(item: HandoffItemRow) {
    setFeedback(null);
    completeHandoff.mutate(item, {
      onError: (err) => {
        setFeedback({
          kind: "error",
          message:
            err instanceof Error
              ? err.message
              : "Could not mark item done. Changes were rolled back.",
        });
      },
    });
  }

  function handleDismiss(item: HandoffItemRow) {
    setFeedback(null);
    dismissHandoff.mutate(item, {
      onError: (err) => {
        setFeedback({
          kind: "error",
          message:
            err instanceof Error
              ? err.message
              : "Could not dismiss item. Changes were rolled back.",
        });
      },
    });
  }

  function handleMove(fromIndex: number, toIndex: number) {
    if (toIndex < 0 || toIndex >= openHandoffs.length) return;
    setFeedback(null);
    reorderHandoff.mutate(
      { items: openHandoffs, fromIndex, toIndex },
      {
        onError: (err) => {
          setFeedback({
            kind: "error",
            message:
              err instanceof Error
                ? err.message
                : "Could not reorder items. Order was restored.",
          });
        },
      },
    );
  }

  async function handleAddDiary(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!isOnline) {
      setFeedback({ kind: "error", message: offlineWriteMessage });
      return;
    }
    if (!newDiaryText.trim()) return;
    try {
      await createDiary.mutateAsync({
        content: newDiaryText,
        entry_date: selectedDate,
        stream_id: newDiaryStream || null,
      });
      setNewDiaryText("");
      setNewDiaryStream("");
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to save diary entry.",
      });
    }
  }

  async function handleSaveDiaryEdit(entry: DiaryEntryRow) {
    setFeedback(null);
    try {
      await updateDiary.mutateAsync({
        id: entry.id,
        content: editDiaryText,
        stream_id: editDiaryStream || null,
      });
      setEditingDiaryId(null);
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to update entry.",
      });
    }
  }

  async function handleSaveWrapUp(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!isOnline) {
      setFeedback({ kind: "error", message: offlineWriteMessage });
      return;
    }
    const note = wrapUpNote.trim();
    const pendingToAdd = wrapUpItems.filter((item) => item.content.trim().length > 0);
    if (!note && pendingToAdd.length === 0) {
      setFeedback({
        kind: "error",
        message: "Write a closing note or add at least one pending item to wrap up.",
      });
      return;
    }

    setWrapUpSaving(true);
    try {
      if (note) {
        await createDiary.mutateAsync({
          content: note,
          entry_date: today,
          stream_id: wrapUpStream || null,
        });
      }
      for (const draft of pendingToAdd) {
        await createHandoff.mutateAsync({
          content: draft.content,
          stream_id: draft.stream_id || null,
          origin_date: today,
        });
      }
      setWrapUpNote("");
      setWrapUpStream("");
      setWrapUpItems([{ id: `w-${Date.now()}`, content: "", stream_id: "" }]);
      setWrapUpOpen(false);
      setFeedback({
        kind: "success",
        message: "Day wrapped up! Pending items are ready for your next session.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to complete wrap-up.",
      });
    } finally {
      setWrapUpSaving(false);
    }
  }

  const dateControls = (
    <div className="rounded-2xl border border-border-warm bg-surface p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Day Log Date
        </span>
        {!isViewingToday && (
          <button
            type="button"
            onClick={() => setSelectedDate(today)}
            className="rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent hover:text-white transition-colors"
          >
            Back to Today
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedDate(addCivilDays(selectedDate, -1))}
          aria-label="Previous Day"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-warm text-ink-muted hover:bg-canvas hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <input
          type="date"
          aria-label="Select diary date"
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) setSelectedDate(e.target.value);
          }}
          className="min-h-[40px] flex-1 rounded-xl border border-border-warm bg-canvas/50 px-2.5 text-center text-sm font-medium text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        <button
          type="button"
          onClick={() => setSelectedDate(addCivilDays(selectedDate, 1))}
          aria-label="Next Day"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-warm text-ink-muted hover:bg-canvas hover:text-ink"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  const upcomingStrip = (
    <section
      data-testid="upcoming-strip"
      className="rounded-2xl border border-border-warm bg-surface p-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Calendar className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Upcoming (7 days)</span>
        </h2>
        <Link
          to="/calendar"
          className="text-xs font-medium text-accent hover:underline"
        >
          Calendar
        </Link>
      </div>

      {upcomingQuery.isLoading ? (
        <p className="text-xs text-ink-muted">Loading events...</p>
      ) : upcomingEvents.length === 0 ? (
        <p className="text-xs text-ink-muted">
          No upcoming events in the next 7 days.
        </p>
      ) : (
        <ul className="space-y-2">
          {upcomingEvents.map((event) => {
            const linked = event.stream_id ? streamById.get(event.stream_id) : null;
            return (
              <li
                key={event.id}
                className="rounded-xl border border-border-warm/80 bg-canvas/50 p-2.5"
              >
                <div className="flex items-baseline justify-between gap-2 text-[11px] font-medium text-ink-muted">
                  <span>{formatRelativeDayLabel(event.event_date, today)}</span>
                  <span>
                    {formatTimeRange(
                      event.all_day,
                      event.start_time,
                      event.end_time,
                    )}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-ink">{event.title}</p>
                {linked && (
                  <div className="mt-1.5">
                    <StreamBadge stream={linked} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            {isViewingToday
              ? "Today"
              : formatRelativeDayLabel(selectedDate, today)}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
            {formatShortCivilDate(selectedDate, { includeYear: true })}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setWrapUpOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-warm bg-surface px-4 text-sm font-medium text-ink shadow-xs hover:bg-canvas"
        >
          <Moon className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>{wrapUpOpen ? "Hide Wrap-Up" : "End-of-Day Wrap-Up"}</span>
        </button>
      </header>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm ${
            feedback.kind === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* End-of-Day Wrap-Up panel */}
      {wrapUpOpen && (
        <section
          data-testid="wrapup-panel"
          className="rounded-2xl border border-accent/30 bg-accent-soft/40 p-4 sm:p-5"
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">
                End-of-Day Wrap-Up
              </h2>
              <p className="text-xs text-ink-muted">
                Save a closing reflection for today and queue anything you want
                waiting at the top of your next session.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWrapUpOpen(false)}
              aria-label="Close wrap-up panel"
              className="rounded-lg p-1.5 text-ink-muted hover:bg-surface hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSaveWrapUp(e)} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="wrapup-note"
                className="block text-sm font-medium text-ink"
              >
                Closing note for today{" "}
                <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              <textarea
                id="wrapup-note"
                value={wrapUpNote}
                onChange={(e) => setWrapUpNote(e.target.value)}
                rows={3}
                placeholder="What moved forward today? Any context you want to remember?"
                className="w-full rounded-xl border border-border-warm bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              <select
                aria-label="Stream for closing note"
                value={wrapUpStream}
                onChange={(e) => setWrapUpStream(e.target.value)}
                className="min-h-[40px] rounded-xl border border-border-warm bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
              >
                <option value="">No linked project / activity</option>
                {activeStreams.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ink">
                  Pending items for next active day
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setWrapUpItems((prev) => [
                      ...prev,
                      { id: `w-${Date.now()}-${prev.length}`, content: "", stream_id: "" },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add another
                </button>
              </div>
              {wrapUpItems.map((draft, idx) => (
                <div key={draft.id} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={draft.content}
                    onChange={(e) =>
                      setWrapUpItems((prev) =>
                        prev.map((row) =>
                          row.id === draft.id
                            ? { ...row, content: e.target.value }
                            : row,
                        ),
                      )
                    }
                    placeholder={`Pending item #${idx + 1}...`}
                    className="min-h-[42px] flex-1 rounded-xl border border-border-warm bg-surface px-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                  <select
                    aria-label={`Stream for pending item ${idx + 1}`}
                    value={draft.stream_id}
                    onChange={(e) =>
                      setWrapUpItems((prev) =>
                        prev.map((row) =>
                          row.id === draft.id
                            ? { ...row, stream_id: e.target.value }
                            : row,
                        ),
                      )
                    }
                    className="min-h-[42px] rounded-xl border border-border-warm bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none sm:w-44"
                  >
                    <option value="">General</option>
                    {activeStreams.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {wrapUpItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setWrapUpItems((prev) =>
                          prev.filter((row) => row.id !== draft.id),
                        )
                      }
                      aria-label="Remove draft row"
                      className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-surface hover:text-rose-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWrapUpOpen(false)}
                className="min-h-[44px] rounded-xl border border-border-warm bg-surface px-4 text-sm font-medium text-ink-muted hover:bg-canvas"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isOnline || wrapUpSaving}
                className="min-h-[44px] rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
              >
                {wrapUpSaving ? "Saving..." : "Save Wrap-Up"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Mobile date controls above main stack */}
      <div className="lg:hidden" data-testid="mobile-date-controls">{dateControls}</div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        {/* Main column */}
        <div className="space-y-6">
          {/* Gap-Proof Pending Pickup Queue */}
          <section
            data-testid="pending-pickup-section"
            className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Pending Pickup
                </h2>
                <p className="text-xs text-ink-muted">
                  Stays here across skipped days until done or dismissed.
                </p>
              </div>
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                {openHandoffs.length}
              </span>
            </div>

            {openHandoffsQuery.isLoading ? (
              <p className="py-4 text-sm text-ink-muted">Loading pending items...</p>
            ) : openHandoffs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-warm bg-canvas/50 px-4 py-6 text-center">
                <CheckCircle2
                  className="mx-auto mb-1.5 h-6 w-6 text-emerald-600/70"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-ink">All caught up</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Add anything you want waiting first thing next time below.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {openHandoffs.map((item, idx) => {
                  const linked = item.stream_id
                    ? streamById.get(item.stream_id)
                    : null;
                  const carriedOver = item.origin_date < today;
                  const originLabel = formatOriginDateLabel(item.origin_date, today);
                  const isEditing = editingHandoffId === item.id;

                  return (
                    <li
                      key={item.id}
                      data-testid="pending-pickup-item"
                      className="rounded-xl border border-border-warm bg-canvas/40 p-3"
                    >
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            value={editHandoffText}
                            onChange={(e) => setEditHandoffText(e.target.value)}
                            autoFocus
                            className="min-h-[42px] w-full rounded-xl border border-border-warm bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <select
                              aria-label="Edit pending stream"
                              value={editHandoffStream}
                              onChange={(e) => setEditHandoffStream(e.target.value)}
                              className="min-h-[38px] rounded-lg border border-border-warm bg-surface px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
                            >
                              <option value="">General</option>
                              {streams
                                .filter(
                                  (s) =>
                                    s.status === "active" ||
                                    s.id === item.stream_id,
                                )
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                            </select>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingHandoffId(null)}
                                className="min-h-[38px] rounded-lg border border-border-warm bg-surface px-3 text-xs text-ink-muted hover:bg-canvas"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={!isOnline || updateHandoff.isPending}
                                onClick={() => void handleSaveHandoffEdit(item)}
                                className="min-h-[38px] rounded-lg bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            disabled={!isOnline}
                            onClick={() => handleComplete(item)}
                            aria-label={`Mark "${item.content}" done`}
                            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-border-warm bg-surface text-transparent transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <p className="text-sm leading-snug text-ink">
                              {item.content}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  carriedOver
                                    ? "bg-carry-bg text-carry-ink"
                                    : "bg-canvas text-ink-muted border border-border-warm/80"
                                }`}
                              >
                                {originLabel}
                              </span>
                              {linked && <StreamBadge stream={linked} />}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              disabled={!isOnline || idx === 0}
                              onClick={() => handleMove(idx, idx - 1)}
                              aria-label="Move up"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!isOnline || idx === openHandoffs.length - 1}
                              onClick={() => handleMove(idx, idx + 1)}
                              aria-label="Move down"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!isOnline}
                              onClick={() => {
                                setEditingHandoffId(item.id);
                                setEditHandoffText(item.content);
                                setEditHandoffStream(item.stream_id ?? "");
                              }}
                              aria-label="Edit pending item"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-40"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!isOnline}
                              onClick={() => handleDismiss(item)}
                              aria-label="Dismiss pending item"
                              title="Dismiss"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <form
              onSubmit={(e) => void handleAddHandoff(e)}
              className="mt-4 flex flex-col gap-2 border-t border-border-warm/60 pt-3.5 sm:flex-row"
            >
              <input
                type="text"
                value={newHandoffText}
                onChange={(e) => setNewHandoffText(e.target.value)}
                disabled={!isOnline}
                placeholder="Add a pending item to check next..."
                className="min-h-[42px] flex-1 rounded-xl border border-border-warm bg-canvas/50 px-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
              />
              <select
                aria-label="Stream for new pending item"
                value={newHandoffStream}
                onChange={(e) => setNewHandoffStream(e.target.value)}
                disabled={!isOnline}
                className="min-h-[42px] rounded-xl border border-border-warm bg-canvas/50 px-2.5 text-xs text-ink focus:border-accent focus:outline-none disabled:opacity-60 sm:w-40"
              >
                <option value="">General</option>
                {activeStreams.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!isOnline || createHandoff.isPending || !newHandoffText.trim()}
                className="min-h-[42px] rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
              >
                Add
              </button>
            </form>
          </section>

          {/* Daily Diary Log */}
          <section
            data-testid="diary-log-section"
            className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                Diary Log
              </h2>
              <span className="text-xs text-ink-muted">
                Markdown supported
              </span>
            </div>

            {diaryQuery.isLoading ? (
              <p className="py-4 text-sm text-ink-muted">Loading entries...</p>
            ) : diaryEntries.length === 0 ? (
              <p className="py-3 text-sm text-ink-muted">
                No diary entries recorded for{" "}
                {formatShortCivilDate(selectedDate)}.
              </p>
            ) : (
              <ul className="space-y-3">
                {diaryEntries.map((entry) => {
                  const linked = entry.stream_id
                    ? streamById.get(entry.stream_id)
                    : null;
                  const isEditing = editingDiaryId === entry.id;
                  const timeLabel = new Date(entry.created_at).toLocaleTimeString(
                    [],
                    { hour: "2-digit", minute: "2-digit" },
                  );

                  return (
                    <li
                      key={entry.id}
                      data-testid="diary-entry-item"
                      className="rounded-xl border border-border-warm bg-canvas/40 p-3.5"
                    >
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <textarea
                            value={editDiaryText}
                            onChange={(e) => setEditDiaryText(e.target.value)}
                            rows={4}
                            autoFocus
                            className="w-full rounded-xl border border-border-warm bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <select
                              aria-label="Edit diary stream"
                              value={editDiaryStream}
                              onChange={(e) => setEditDiaryStream(e.target.value)}
                              className="min-h-[38px] rounded-lg border border-border-warm bg-surface px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
                            >
                              <option value="">None</option>
                              {streams
                                .filter(
                                  (s) =>
                                    s.status === "active" ||
                                    s.id === entry.stream_id,
                                )
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                            </select>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingDiaryId(null)}
                                className="min-h-[38px] rounded-lg border border-border-warm bg-surface px-3 text-xs text-ink-muted hover:bg-canvas"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={!isOnline || updateDiary.isPending}
                                onClick={() => void handleSaveDiaryEdit(entry)}
                                className="min-h-[38px] rounded-lg bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-medium text-ink-muted">
                                {timeLabel}
                              </span>
                              {linked && <StreamBadge stream={linked} />}
                            </div>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={!isOnline}
                                onClick={() => {
                                  setEditingDiaryId(entry.id);
                                  setEditDiaryText(entry.content);
                                  setEditDiaryStream(entry.stream_id ?? "");
                                }}
                                aria-label="Edit diary entry"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-40"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              {confirmDeleteDiaryId === entry.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={!isOnline || deleteDiary.isPending}
                                    onClick={() => {
                                      void deleteDiary.mutateAsync(entry.id);
                                      setConfirmDeleteDiaryId(null);
                                    }}
                                    className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteDiaryId(null)}
                                    className="rounded-lg border border-border-warm bg-surface px-2 py-1 text-xs text-ink-muted"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!isOnline}
                                  onClick={() => setConfirmDeleteDiaryId(entry.id)}
                                  aria-label="Delete diary entry"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <MarkdownContent content={entry.content} />
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <form
              onSubmit={(e) => void handleAddDiary(e)}
              className="mt-4 space-y-2.5 border-t border-border-warm/60 pt-3.5"
            >
              <textarea
                value={newDiaryText}
                onChange={(e) => setNewDiaryText(e.target.value)}
                disabled={!isOnline}
                rows={3}
                placeholder={`Write a log entry for ${formatRelativeDayLabel(selectedDate, today).toLowerCase()}...`}
                className="w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  aria-label="Stream for new diary entry"
                  value={newDiaryStream}
                  onChange={(e) => setNewDiaryStream(e.target.value)}
                  disabled={!isOnline}
                  className="min-h-[40px] rounded-xl border border-border-warm bg-canvas/50 px-3 text-xs text-ink focus:border-accent focus:outline-none disabled:opacity-60"
                >
                  <option value="">No project / activity</option>
                  {activeStreams.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!isOnline || createDiary.isPending || !newDiaryText.trim()}
                  className="min-h-[40px] rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                >
                  Log entry
                </button>
              </div>
            </form>
          </section>

          {/* Completed on Date */}
          <section
            data-testid="completed-section"
            className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                Completed {isViewingToday ? "Today" : `on ${formatShortCivilDate(selectedDate)}`}
              </h2>
              <span className="text-xs font-medium text-ink-muted">
                {completedItems.length}
              </span>
            </div>

            {completedQuery.isLoading ? (
              <p className="text-sm text-ink-muted">Loading completed items...</p>
            ) : completedItems.length === 0 ? (
              <p className="text-sm text-ink-muted">
                Nothing checked off on this date yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {completedItems.map((item) => {
                  const linked = item.stream_id
                    ? streamById.get(item.stream_id)
                    : null;
                  return (
                    <li
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-xl border border-border-warm/70 bg-canvas/30 px-3 py-2.5"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm text-ink-muted line-through">
                          {item.content}
                        </p>
                        {linked && <StreamBadge stream={linked} />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right sidebar column on desktop */}
        <aside className="space-y-6">
          <div className="hidden lg:block" data-testid="desktop-date-controls">{dateControls}</div>
          {upcomingStrip}
        </aside>
      </div>
    </div>
  );
}
