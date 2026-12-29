import {
  Archive,
  ArrowRightCircle,
  Check,
  Edit3,
  Lightbulb,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { StreamBadge } from "~/components/stream-badge";
import {
  useCreateIdea,
  useDeleteIdea,
  useIdeas,
  usePromoteIdeaToHandoff,
  useUpdateIdea,
} from "~/hooks/use-ideas";
import { useStreamMap } from "~/hooks/use-streams";
import type { IdeaRow } from "~/lib/database.types";
import { formatShortCivilDate, timestampToLocalCivilDate } from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";

type IdeaFilter = "unassigned" | "active" | "archived";

export function meta() {
  return [{ title: "Ideas Inbox — Agenda" }];
}

export default function IdeasRoute() {
  const { isOnline, offlineWriteMessage } = useOnlineStatus();
  const ideasQuery = useIdeas();
  const { streams, streamById } = useStreamMap();
  const createIdea = useCreateIdea();
  const updateIdea = useUpdateIdea();
  const deleteIdea = useDeleteIdea();
  const promoteIdea = usePromoteIdeaToHandoff();

  const [filter, setFilter] = useState<IdeaFilter>("unassigned");
  const [newContent, setNewContent] = useState("");
  const [newStreamId, setNewStreamId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const allIdeas = ideasQuery.data ?? [];
  const activeStreams = streams.filter((s) => s.status === "active");

  const filtered = allIdeas.filter((idea) => {
    if (filter === "unassigned") {
      return idea.status === "inbox" && idea.stream_id === null;
    }
    if (filter === "active") {
      return idea.status === "inbox";
    }
    return idea.status === "archived";
  });

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!isOnline) {
      setFeedback({ kind: "error", message: offlineWriteMessage });
      return;
    }
    if (!newContent.trim()) return;
    try {
      await createIdea.mutateAsync({
        content: newContent,
        stream_id: newStreamId || null,
      });
      setNewContent("");
      setNewStreamId("");
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to save idea.",
      });
    }
  }

  async function handleSaveEdit(idea: IdeaRow) {
    setFeedback(null);
    try {
      await updateIdea.mutateAsync({ id: idea.id, content: editContent });
      setEditingId(null);
      setEditContent("");
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to update idea.",
      });
    }
  }

  async function handlePromote(idea: IdeaRow) {
    setFeedback(null);
    try {
      await promoteIdea.mutateAsync(idea.id);
      setFeedback({
        kind: "success",
        message: "Promoted to Pending Pickup on Today.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not promote idea. Refreshing list.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Ideas Inbox
        </h1>
        <p className="mt-0.5 text-sm text-ink-muted">
          Park mid-day sparks here, tag them to a project, or promote them straight to Pending Pickup.
        </p>
      </header>

      {/* Inline quick-add */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="flex flex-col gap-2.5 rounded-2xl border border-border-warm bg-surface p-3.5 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Capture a quick idea..."
          disabled={!isOnline}
          className="min-h-[44px] flex-1 rounded-xl border border-border-warm bg-canvas/50 px-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
        />
        <select
          aria-label="Assign stream"
          value={newStreamId}
          onChange={(e) => setNewStreamId(e.target.value)}
          disabled={!isOnline}
          className="min-h-[44px] rounded-xl border border-border-warm bg-canvas/50 px-3 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60 sm:w-48"
        >
          <option value="">General Inbox</option>
          {activeStreams.map((stream) => (
            <option key={stream.id} value={stream.id}>
              {stream.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!isOnline || createIdea.isPending || !newContent.trim()}
          className="min-h-[44px] rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
        >
          Add idea
        </button>
      </form>

      {/* Filter tabs */}
      <div
        className="flex flex-wrap gap-1.5 rounded-2xl border border-border-warm bg-surface p-2"
        role="tablist"
        aria-label="Ideas filter"
      >
        {(
          [
            {
              id: "unassigned",
              label: "Unassigned Inbox",
              count: allIdeas.filter(
                (i) => i.status === "inbox" && i.stream_id === null,
              ).length,
            },
            {
              id: "active",
              label: "All Active",
              count: allIdeas.filter((i) => i.status === "inbox").length,
            },
            {
              id: "archived",
              label: "Archived",
              count: allIdeas.filter((i) => i.status === "archived").length,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-colors ${
              filter === tab.id
                ? "bg-accent-soft text-accent"
                : "text-ink-muted hover:bg-canvas hover:text-ink"
            }`}
          >
            <span>{tab.label}</span>
            <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-ink-muted">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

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

      {ideasQuery.isLoading ? (
        <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center text-sm text-ink-muted">
          Loading ideas...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-warm bg-surface p-10 text-center">
          <Lightbulb className="mx-auto mb-2 h-7 w-7 text-ink-muted/60" aria-hidden="true" />
          <p className="text-sm font-medium text-ink">
            {filter === "unassigned"
              ? "General Inbox is clear"
              : filter === "active"
                ? "No active ideas right now"
                : "No archived ideas"}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((idea) => {
            const linkedStream = idea.stream_id
              ? streamById.get(idea.stream_id)
              : null;
            const isEditing = editingId === idea.id;
            const createdDate = timestampToLocalCivilDate(idea.created_at);

            return (
              <li
                key={idea.id}
                data-testid="idea-item"
                className="rounded-2xl border border-border-warm bg-surface p-4 shadow-xs"
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      rows={3}
                      autoFocus
                      className="w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[40px] rounded-xl border border-border-warm px-3 text-sm text-ink-muted hover:bg-canvas"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!isOnline || updateIdea.isPending}
                        onClick={() => void handleSaveEdit(idea)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent px-3 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                        {idea.content}
                      </p>
                      <span className="shrink-0 text-xs text-ink-muted">
                        {formatShortCivilDate(createdDate)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-warm/60 pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {linkedStream && <StreamBadge stream={linkedStream} />}
                        <select
                          aria-label="Change stream"
                          value={idea.stream_id ?? ""}
                          disabled={!isOnline || updateIdea.isPending}
                          onChange={(e) => {
                            void updateIdea
                              .mutateAsync({
                                id: idea.id,
                                stream_id: e.target.value || null,
                              })
                              .catch((err) =>
                                setFeedback({
                                  kind: "error",
                                  message:
                                    err instanceof Error
                                      ? err.message
                                      : "Failed to assign stream.",
                                }),
                              );
                          }}
                          className="min-h-[38px] rounded-lg border border-border-warm bg-canvas/60 px-2.5 text-xs text-ink focus:border-accent focus:outline-none disabled:opacity-50"
                        >
                          <option value="">General Inbox</option>
                          {streams
                            .filter(
                              (s) => s.status === "active" || s.id === idea.stream_id,
                            )
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {idea.status === "inbox" && (
                          <button
                            type="button"
                            disabled={!isOnline || promoteIdea.isPending}
                            onClick={() => void handlePromote(idea)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-accent-soft px-3 text-xs font-medium text-accent hover:bg-accent hover:text-white transition-colors disabled:opacity-50"
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5" />
                            Promote to Pending
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={() => {
                            setEditingId(idea.id);
                            setEditContent(idea.content);
                          }}
                          aria-label="Edit idea"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-40"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        {idea.status === "inbox" ? (
                          <button
                            type="button"
                            disabled={!isOnline || updateIdea.isPending}
                            onClick={() =>
                              void updateIdea.mutateAsync({
                                id: idea.id,
                                status: "archived",
                              })
                            }
                            aria-label="Archive idea"
                            title="Archive"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-40"
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!isOnline || updateIdea.isPending}
                            onClick={() =>
                              void updateIdea.mutateAsync({
                                id: idea.id,
                                status: "inbox",
                              })
                            }
                            aria-label="Restore idea"
                            title="Restore to Inbox"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-accent hover:bg-accent-soft disabled:opacity-40"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                        )}
                        {confirmDeleteId === idea.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!isOnline || deleteIdea.isPending}
                              onClick={() => {
                                void deleteIdea.mutateAsync(idea.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[36px] rounded-lg bg-rose-600 px-2.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] rounded-lg border border-border-warm px-2 text-xs text-ink-muted hover:bg-canvas"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!isOnline}
                            onClick={() => setConfirmDeleteId(idea.id)}
                            aria-label="Delete idea"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
