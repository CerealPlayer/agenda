import {
  Archive,
  CheckSquare,
  Edit3,
  Lightbulb,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { StreamModal } from "~/components/stream-modal";
import {
  useStreamMetrics,
  useStreams,
  useUpdateStream,
} from "~/hooks/use-streams";
import type { StreamKind, StreamRow, StreamStatus } from "~/lib/database.types";
import { formatRelativeDayLabel, getLocalToday } from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";

export function meta() {
  return [{ title: "Projects & Activities — Agenda" }];
}

export default function ProjectsRoute() {
  const { isOnline } = useOnlineStatus();
  const streamsQuery = useStreams();
  const allStreams = streamsQuery.data ?? [];
  const metricsQuery = useStreamMetrics(allStreams);
  const updateStream = useUpdateStream();

  const [kindFilter, setKindFilter] = useState<"all" | StreamKind>("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "inactive" | "all">("active");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStream, setEditingStream] = useState<StreamRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const today = getLocalToday();
  const metrics = metricsQuery.data ?? {};

  const filtered = allStreams.filter((stream) => {
    if (kindFilter !== "all" && stream.kind !== kindFilter) return false;
    if (statusFilter === "active") return stream.status === "active";
    if (statusFilter === "inactive") return stream.status !== "active";
    return true;
  });

  async function handleQuickStatus(stream: StreamRow, status: StreamStatus) {
    setActionError(null);
    try {
      await updateStream.mutateAsync({ id: stream.id, status });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update stream status.",
      );
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Projects & Activities
          </h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            Track pulse, open handoffs, ideas, and logs across everything ongoing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/ideas"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-warm bg-surface px-3.5 text-sm font-medium text-ink hover:bg-canvas"
          >
            <Lightbulb className="h-4 w-4 text-carry-ink" aria-hidden="true" />
            <span>Ideas Inbox</span>
          </Link>
          <button
            type="button"
            disabled={!isOnline}
            onClick={() => {
              setEditingStream(null);
              setModalOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-white shadow-sm hover:bg-accent-hover disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Stream</span>
          </button>
        </div>
      </header>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by kind">
          {(
            [
              { id: "all", label: "All" },
              { id: "project", label: "Projects" },
              { id: "activity", label: "Activities" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKindFilter(tab.id)}
              className={`min-h-[40px] rounded-xl px-3.5 text-sm font-medium transition-colors ${
                kindFilter === tab.id
                  ? "bg-accent-soft text-accent"
                  : "text-ink-muted hover:bg-canvas hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {(
            [
              { id: "active", label: "Active" },
              { id: "inactive", label: "Paused & Archived" },
              { id: "all", label: "All statuses" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors ${
                statusFilter === tab.id
                  ? "bg-ink text-white"
                  : "bg-canvas text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700"
        >
          {actionError}
        </div>
      )}

      {streamsQuery.isLoading ? (
        <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center text-sm text-ink-muted">
          Loading streams...
        </div>
      ) : streamsQuery.isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          Failed to load projects and activities. Please try again.
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-warm bg-surface p-10 text-center">
          <p className="text-base font-medium text-ink">
            {allStreams.length === 0
              ? "No projects or activities yet"
              : "No streams match these filters"}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {allStreams.length === 0
              ? "Create your first stream to link handoffs, mid-day ideas, diary notes, and calendar dates."
              : "Try switching the kind or status filter above."}
          </p>
          {allStreams.length === 0 && (
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => {
                setEditingStream(null);
                setModalOpen(true);
              }}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create first stream
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((stream) => {
            const pulse = metrics[stream.id] ?? {
              openHandoffCount: 0,
              activeIdeaCount: 0,
              lastTouchedDate: null,
            };
            const lastTouchedLabel = pulse.lastTouchedDate
              ? `Touched ${formatRelativeDayLabel(pulse.lastTouchedDate, today)}`
              : "Not touched yet";

            return (
              <article
                key={stream.id}
                data-testid="stream-card"
                className="flex flex-col rounded-2xl border border-border-warm bg-surface p-5 shadow-xs transition-shadow hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/projects/${stream.id}`}
                    className="group min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: stream.color }}
                        aria-hidden="true"
                      />
                      <h2 className="truncate text-base font-semibold text-ink group-hover:text-accent">
                        {stream.name}
                      </h2>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-canvas px-2 py-0.5 text-[11px] font-medium capitalize text-ink-muted">
                        {stream.kind}
                      </span>
                      {stream.status !== "active" && (
                        <span className="rounded-md bg-carry-bg px-2 py-0.5 text-[11px] font-medium capitalize text-carry-ink">
                          {stream.status}
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="flex shrink-0 items-center gap-1">
                    {stream.status === "active" ? (
                      <button
                        type="button"
                        disabled={!isOnline || updateStream.isPending}
                        onClick={() => void handleQuickStatus(stream, "archived")}
                        aria-label={`Archive ${stream.name}`}
                        title="Archive"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-40"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!isOnline || updateStream.isPending}
                        onClick={() => void handleQuickStatus(stream, "active")}
                        aria-label={`Restore ${stream.name}`}
                        title="Restore to Active"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-accent hover:bg-accent-soft disabled:opacity-40"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={() => {
                        setEditingStream(stream);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${stream.name}`}
                      title="Edit"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-40"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {stream.description && (
                  <p className="mt-3 line-clamp-2 text-sm text-ink-muted">
                    {stream.description}
                  </p>
                )}

                <Link
                  to={`/projects/${stream.id}`}
                  className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border-warm/70 pt-3.5 mt-4 text-xs text-ink-muted hover:text-ink"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-medium text-ink">
                      <CheckSquare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      {pulse.openHandoffCount}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-ink">
                      <Lightbulb className="h-3.5 w-3.5 text-carry-ink" aria-hidden="true" />
                      {pulse.activeIdeaCount}
                    </span>
                  </div>
                  <span>{lastTouchedLabel}</span>
                </Link>
              </article>
            );
          })}
        </div>
      )}

      <StreamModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        stream={editingStream}
      />
    </div>
  );
}
