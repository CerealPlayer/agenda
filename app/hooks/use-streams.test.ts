import { describe, expect, it } from "vitest";
import type { StreamRow } from "~/lib/database.types";
import { computeStreamMetrics } from "./use-streams";

const baseStreams: StreamRow[] = [
  {
    id: "s1",
    user_id: "u1",
    name: "Diary App",
    kind: "project",
    color: "#4F46E5",
    status: "active",
    description: null,
    sort_order: 0,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
  },
  {
    id: "s2",
    user_id: "u1",
    name: "Running",
    kind: "activity",
    color: "#059669",
    status: "active",
    description: null,
    sort_order: 1,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
  },
];

describe("computeStreamMetrics", () => {
  it("computes open handoff counts, active idea counts, and derived last-touched dates", () => {
    const metrics = computeStreamMetrics(
      baseStreams,
      [
        { stream_id: "s1", status: "open", origin_date: "2026-12-20", resolved_date: null },
        { stream_id: "s1", status: "open", origin_date: "2026-12-22", resolved_date: null },
        {
          stream_id: "s1",
          status: "done",
          origin_date: "2026-12-19",
          resolved_date: "2026-12-25",
        },
        { stream_id: null, status: "open", origin_date: "2026-12-28", resolved_date: null },
      ],
      [
        { stream_id: "s1", status: "inbox", created_at: "2026-12-24T12:00:00Z" },
        { stream_id: "s1", status: "archived", created_at: "2026-12-27T12:00:00Z" },
      ],
      [{ stream_id: "s1", entry_date: "2026-12-26" }],
    );

    expect(metrics.s1).toEqual({
      openHandoffCount: 2,
      activeIdeaCount: 1,
      lastTouchedDate: "2026-12-27",
    });
    expect(metrics.s2).toEqual({
      openHandoffCount: 0,
      activeIdeaCount: 0,
      lastTouchedDate: null,
    });
  });
});
