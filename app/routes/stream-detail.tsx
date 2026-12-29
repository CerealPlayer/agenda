import {
  Archive,
  ArrowLeft,
  ArrowRightCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Edit3,
  Lightbulb,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { EventModal } from "~/components/event-modal";
import { MarkdownContent } from "~/components/markdown-content";
import { StreamModal } from "~/components/stream-modal";
import { useStreamUpcomingEvents } from "~/hooks/use-calendar-events";
import {
  useCreateDiaryEntry,
  useStreamDiaryEntries,
} from "~/hooks/use-diary";
import {
  useCompleteHandoff,
  useCreateHandoff,
  useStreamHandoffs,
} from "~/hooks/use-handoffs";
import {
  useCreateIdea,
  usePromoteIdeaToHandoff,
  useStreamIdeas,
  useUpdateIdea,
} from "~/hooks/use-ideas";
import { useStreams } from "~/hooks/use-streams";
import type { CalendarEventRow } from "~/lib/database.types";
import {
  formatOriginDateLabel,
  formatShortCivilDate,
  formatTimeRange,
  getLocalToday,
} from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";

type InlineMode = "handoff" | "idea" | "diary";

export function meta() {
  return [{ title: "Stream Detail — Agenda" }];
}

export default function StreamDetailRoute() {
  const { streamId = "" } = useParams();
  const navigate = useNavigate();
  const today = getLocalToday();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  const streamsQuery = useStreams();
  const streams = streamsQuery.data ?? [];
  const stream = streams.find((s) => s.id === streamId);

  const handoffsQuery = useStreamHandoffs(streamId, Boolean(stream));
  const ideasQuery = useStreamIdeas(streamId, Boolean(stream));
  const diaryQuery = useStreamDiaryEntries(streamId, Boolean(stream));
  const eventsQuery = useStreamUpcomingEvents(streamId, today, Boolean(stream));

  const createHandoff = useCreateHandoff();
  const completeHandoff = useCompleteHandoff();
  const createIdea = useCreateIdea();
  const updateIdea = useUpdateIdea();
  const promoteIdea = usePromoteIdeaToHandoff();
  const createDiary = useCreateDiaryEntry();

  const [streamModalOpen, setStreamModalOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventRow | null>(null);

  const [inlineMode, setInlineMode] = useState<InlineMode>("handoff");
  const [inlineText, setInlineText] = useState("");
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  if (streamsQuery.isLoading) {
    return (
      <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center text-sm text-ink-muted">
        Loading stream...
      </div>
    );
  }

  if (!stream) {
    return (
      <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center">
        <h1 className="text-lg font-semibold text-ink">Stream not found</h1>
        <p className="mt-1 text-sm text-ink-muted">
          This project or activity may have been deleted or does not exist.
        </p>
        <Link
          to="/projects"
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects & Activities
        </Link>
      </div>
    );
  }

  const allHandoffs = handoffsQuery.data ?? [];
  const openHandoffs = allHandoffs.filter((h) => h.status === "open");
  const recentCompleted = allHandoffs
    .filter((h) => h.status === "done")
    .slice(0, 10);
  const activeIdeas = ideasQuery.data ?? [];
  const diaryEntries = diaryQuery.data ?? [];
  const upcomingEvents = eventsQuery.data ?? [];

  async function handleInlineCreate(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!isOnline) {
      setFeedback({ kind: "error", message: offlineWriteMessage });
      return;
    }
    if (!inlineText.trim()) return;

    try {
      if (inlineMode === "handoff") {
        await createHandoff.mutateAsync({
          content: inlineText,
          stream_id: streamId,
          origin_date: today,
        });
      } else if (inlineMode === "idea") {
        await createIdea.mutateAsync({
          content: inlineText,
          stream_id: streamId,
        });
      } else {
        await createDiary.mutateAsync({
          content: inlineText,
          entry_date: today,
          stream_id: streamId,
        });
      }
      setInlineText("");
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to save item.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        All Projects & Activities
      </Link>

      {/* Stream header */}
      <header className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-5 shadow-xs sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="h-4 w-4 shrink-0 rounded-full"
              style={{ backgroundColor: stream.color }}
              aria-hidden="true"
            />
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              {stream.name}
            </h1>
            <span className="rounded-md bg-canvas px-2 py-0.5 text-xs font-medium capitalize text-ink-muted">
              {stream.kind}
            </span>
            {stream.status !== "active" && (
              <span className="rounded-md bg-carry-bg px-2 py-0.5 text-xs font-medium capitalize text-carry-ink">
                {stream.status}
              </span>
            )}
          </div>
          {stream.description && (
            <p className="text-sm text-ink-muted">{stream.description}</p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!isOnline}
            onClick={() => {
              setEditingEvent(null);
              setEventModalOpen(true);
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
          >
            <Calendar className="h-4 w-4 text-accent" />
            Add Event
          </button>
          <button
            type="button"
            disabled={!isOnline}
            onClick={() => setStreamModalOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
          >
            <Edit3 className="h-4 w-4" />
            Edit
          </button>
        </div>
      </header>

      {/* Inline pre-linked quick add */}
      <section className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(
            [
              { id: "handoff", label: "Pending Handoff", icon: CheckSquare },
              { id: "idea", label: "Idea", icon: Lightbulb },
              { id: "diary", label: "Diary Note", icon: BookOpen },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setInlineMode(id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                inlineMode === id
                  ? "bg-accent-soft text-accent"
                  : "bg-canvas text-ink-muted hover:text-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleInlineCreate(e)} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={inlineText}
            onChange={(e) => setInlineText(e.target.value)}
            disabled={!isOnline}
            placeholder={`Add ${inlineMode === "handoff" ? "pending item" : inlineMode === "idea" ? "idea" : "diary note"} linked to ${stream.name}...`}
            className="min-h-[44px] flex-1 rounded-xl border border-border-warm bg-canvas/50 px-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={
              !isOnline ||
              !inlineText.trim() ||
              createHandoff.isPending ||
              createIdea.isPending ||
              createDiary.isPending
            }
            className="min-h-[44px] rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
          >
            Add to {stream.name}
          </button>
        </form>
      </section>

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
            aria-label="Dismiss message"
            className="p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending & Recent Completed Handoffs */}
        <section className="rounded-2xl border border-border-warm bg-surface p-4 sm:p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <CheckSquare className="h-4 w-4 text-accent" />
            <span>Pending Handoffs ({openHandoffs.length})</span>
          </h2>
          {openHandoffs.length === 0 ? (
            <p className="text-sm text-ink-muted">No open handoffs for this stream.</p>
          ) : (
            <ul className="space-y-2">
              {openHandoffs.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 rounded-xl border border-border-warm bg-canvas/40 p-3"
                >
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => completeHandoff.mutate(item)}
                    aria-label={`Mark "${item.content}" done`}
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-border-warm bg-surface text-transparent hover:border-accent hover:text-accent disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink">{item.content}</p>
                    <span className="mt-1 inline-block text-xs text-ink-muted">
                      {formatOriginDateLabel(item.origin_date, today)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {recentCompleted.length > 0 && (
            <div className="border-t border-border-warm/60 pt-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Recent Completed
              </h3>
              <ul className="space-y-1.5">
                {recentCompleted.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-2 text-sm text-ink-muted"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="line-through">{item.content}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Active Ideas */}
        <section className="rounded-2xl border border-border-warm bg-surface p-4 sm:p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <Lightbulb className="h-4 w-4 text-carry-ink" />
            <span>Ideas ({activeIdeas.length})</span>
          </h2>
          {activeIdeas.length === 0 ? (
            <p className="text-sm text-ink-muted">No active ideas linked yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {activeIdeas.map((idea) => (
                <li
                  key={idea.id}
                  className="rounded-xl border border-border-warm bg-canvas/40 p-3 space-y-2.5"
                >
                  <p className="whitespace-pre-wrap text-sm text-ink">{idea.content}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!isOnline || promoteIdea.isPending}
                      onClick={() => {
                        setFeedback(null);
                        void promoteIdea
                          .mutateAsync(idea.id)
                          .then(() =>
                            setFeedback({
                              kind: "success",
                              message: "Idea promoted to Pending Handoff.",
                            }),
                          )
                          .catch((err) =>
                            setFeedback({
                              kind: "error",
                              message:
                                err instanceof Error
                                  ? err.message
                                  : "Could not promote idea.",
                            }),
                          );
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 text-xs font-medium text-accent hover:bg-accent hover:text-white transition-colors disabled:opacity-50"
                    >
                      <ArrowRightCircle className="h-3.5 w-3.5" />
                      Promote to Pending
                    </button>
                    <button
                      type="button"
                      disabled={!isOnline || updateIdea.isPending}
                      onClick={() =>
                        void updateIdea.mutateAsync({
                          id: idea.id,
                          status: "archived",
                        })
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border-warm bg-surface px-2.5 text-xs text-ink-muted hover:text-ink disabled:opacity-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Chronological Diary Entries */}
        <section className="rounded-2xl border border-border-warm bg-surface p-4 sm:p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <BookOpen className="h-4 w-4 text-accent" />
            <span>Diary History ({diaryEntries.length})</span>
          </h2>
          {diaryEntries.length === 0 ? (
            <p className="text-sm text-ink-muted">No diary entries linked yet.</p>
          ) : (
            <ul className="space-y-3">
              {diaryEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-border-warm bg-canvas/40 p-3.5"
                >
                  <p className="mb-1.5 text-xs font-medium text-ink-muted">
                    {formatShortCivilDate(entry.entry_date, { includeYear: true })}
                  </p>
                  <MarkdownContent content={entry.content} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Upcoming Events */}
        <section className="rounded-2xl border border-border-warm bg-surface p-4 sm:p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <Calendar className="h-4 w-4 text-accent" />
            <span>Upcoming Events ({upcomingEvents.length})</span>
          </h2>
          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-ink-muted">No upcoming events for this stream.</p>
          ) : (
            <ul className="space-y-2">
              {upcomingEvents.map((event) => (
                <li key={event.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEvent(event);
                      setEventModalOpen(true);
                    }}
                    className="w-full rounded-xl border border-border-warm bg-canvas/40 p-3 text-left hover:bg-canvas"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs text-ink-muted">
                      <span>{formatShortCivilDate(event.event_date, { includeYear: true })}</span>
                      <span>
                        {formatTimeRange(
                          event.all_day,
                          event.start_time,
                          event.end_time,
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-ink">{event.title}</p>
                    {event.notes && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
                        {event.notes}
                      </p>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <StreamModal
        open={streamModalOpen}
        onClose={() => setStreamModalOpen(false)}
        stream={stream}
        onDeleted={() => navigate("/projects", { replace: true })}
      />

      <EventModal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        streams={streams}
        event={editingEvent}
        defaultDate={today}
        defaultStreamId={stream.id}
      />
    </div>
  );
}
