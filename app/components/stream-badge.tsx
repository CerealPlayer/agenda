import { Link } from "react-router";
import type { StreamRow } from "~/lib/database.types";
import { getSoftTintBackground } from "~/lib/stream-colors";

interface StreamBadgeProps {
  stream: StreamRow | null | undefined;
  linkable?: boolean;
  className?: string;
}

export function StreamBadge({
  stream,
  linkable = true,
  className = "",
}: StreamBadgeProps) {
  if (!stream) return null;

  const content = (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-opacity ${
        linkable ? "hover:opacity-85" : ""
      } ${className}`}
      style={{
        backgroundColor: getSoftTintBackground(stream.color, 0.12),
        color: stream.color,
      }}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: stream.color }}
        aria-hidden="true"
      />
      <span className="truncate">{stream.name}</span>
    </span>
  );

  if (!linkable) return content;

  return (
    <Link
      to={`/projects/${stream.id}`}
      className="inline-flex max-w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 rounded-full"
      onClick={(e) => e.stopPropagation()}
    >
      {content}
    </Link>
  );
}
