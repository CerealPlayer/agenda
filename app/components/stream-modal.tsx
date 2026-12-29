import { Trash2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  useCreateStream,
  useDeleteStream,
  useUpdateStream,
} from "~/hooks/use-streams";
import type {
  StreamKind,
  StreamRow,
  StreamStatus,
} from "~/lib/database.types";
import { useOnlineStatus } from "~/lib/online-status";
import {
  DEFAULT_STREAM_COLOR,
  STREAM_PRESET_COLORS,
} from "~/lib/stream-colors";

interface StreamModalProps {
  open: boolean;
  onClose: () => void;
  stream?: StreamRow | null;
  onDeleted?: () => void;
}

export function StreamModal({
  open,
  onClose,
  stream,
  onDeleted,
}: StreamModalProps) {
  const { isOnline, offlineWriteMessage } = useOnlineStatus();
  const createStream = useCreateStream();
  const updateStream = useUpdateStream();
  const deleteStream = useDeleteStream();

  const isEditing = Boolean(stream);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<StreamKind>("project");
  const [color, setColor] = useState<string>(DEFAULT_STREAM_COLOR);
  const [status, setStatus] = useState<StreamStatus>("active");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(stream?.name ?? "");
    setKind(stream?.kind ?? "project");
    setColor(stream?.color ?? DEFAULT_STREAM_COLOR);
    setStatus(stream?.status ?? "active");
    setDescription(stream?.description ?? "");
    setError(null);
    setConfirmDelete(false);
  }, [open, stream]);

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
    createStream.isPending || updateStream.isPending || deleteStream.isPending;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isOnline) {
      setError(offlineWriteMessage);
      return;
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter a name for this stream.");
      return;
    }

    try {
      if (stream) {
        await updateStream.mutateAsync({
          id: stream.id,
          name: trimmedName,
          kind,
          color,
          status,
          description: description.trim() || null,
        });
      } else {
        await createStream.mutateAsync({
          name: trimmedName,
          kind,
          color,
          status,
          description: description.trim() || null,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save stream.");
    }
  }

  async function handleDelete() {
    if (!stream) return;
    setError(null);
    if (!isOnline) {
      setError(offlineWriteMessage);
      return;
    }
    try {
      await deleteStream.mutateAsync(stream.id);
      onClose();
      onDeleted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete stream.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="stream-modal-title"
    >
      <div
        className="w-full max-w-md rounded-t-2xl border border-border-warm bg-surface p-5 shadow-xl sm:rounded-2xl sm:p-6 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="stream-modal-title" className="text-lg font-semibold text-ink">
            {isEditing ? "Edit stream" : "New project or activity"}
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
            <label htmlFor="stream-name" className="mb-1.5 block text-sm font-medium text-ink">
              Name
            </label>
            <input
              id="stream-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Side App, Marathon Training"
              autoFocus
              className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-ink">Kind</span>
            <div className="grid grid-cols-2 gap-2">
              {(["project", "activity"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setKind(option)}
                  className={`min-h-[44px] rounded-xl border px-3 text-sm font-medium capitalize transition-colors ${
                    kind === option
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border-warm bg-surface text-ink-muted hover:bg-canvas hover:text-ink"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-ink">Color</span>
            <div className="flex flex-wrap items-center gap-2">
              {STREAM_PRESET_COLORS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setColor(preset.hex)}
                  aria-label={preset.label}
                  className={`h-8 w-8 rounded-full transition-transform ${
                    color.toLowerCase() === preset.hex.toLowerCase()
                      ? "scale-110 ring-2 ring-ink ring-offset-2"
                      : "hover:scale-105"
                  }`}
                  style={{ backgroundColor: preset.hex }}
                />
              ))}
              <label className="ml-1 flex items-center gap-1.5 text-xs text-ink-muted">
                <span>Custom</span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-8 w-8 cursor-pointer rounded border border-border-warm bg-transparent p-0"
                  aria-label="Custom color"
                />
              </label>
            </div>
          </div>

          {isEditing && (
            <div>
              <label htmlFor="stream-status" className="mb-1.5 block text-sm font-medium text-ink">
                Status
              </label>
              <select
                id="stream-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as StreamStatus)}
                className="min-h-[44px] w-full rounded-xl border border-border-warm bg-canvas/50 px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="stream-desc" className="mb-1.5 block text-sm font-medium text-ink">
              Description <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <textarea
              id="stream-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Short note about scope or goal"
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
              <p className="font-medium">Delete "{stream?.name}"?</p>
              <p className="mt-1 text-xs text-rose-700">
                Linked handoffs, ideas, diary entries, and events will be kept as
                unassigned items.
              </p>
              <div className="mt-3 flex gap-2">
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

          <div className="flex items-center justify-between gap-2 pt-2">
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
                {isPending ? "Saving..." : isEditing ? "Save changes" : "Create"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
