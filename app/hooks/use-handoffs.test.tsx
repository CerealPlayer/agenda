import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HandoffItemRow } from "~/lib/database.types";
import { getLocalToday } from "~/lib/dates";
import { queryKeys } from "~/lib/query-keys";

const mockSingle = vi.fn();

vi.mock("~/lib/supabase", () => ({
  requireSupabase: () => ({
    from: () => ({
      update: () => ({
        eq: () => ({
          select: () => ({
            single: mockSingle,
          }),
        }),
      }),
    }),
  }),
}));

import { useCompleteHandoff } from "./use-handoffs";

const sampleItem: HandoffItemRow = {
  id: "h1",
  user_id: "u1",
  stream_id: null,
  content: "Check deploy logs",
  status: "open",
  origin_date: "2026-12-25",
  resolved_at: null,
  resolved_date: null,
  sort_order: 0,
  created_at: "2026-12-25T17:00:00Z",
  updated_at: "2026-12-25T17:00:00Z",
};

describe("useCompleteHandoff optimistic rollback", () => {
  beforeEach(() => {
    mockSingle.mockReset();
  });

  it("removes the item optimistically and restores it if the server request fails", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const today = getLocalToday();
    queryClient.setQueryData(queryKeys.handoffs.open(), [sampleItem]);
    queryClient.setQueryData(queryKeys.handoffs.completedByDate(today), []);

    let rejectRequest!: (reason: Error) => void;
    mockSingle.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectRequest = reject;
        }),
    );

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useCompleteHandoff(), { wrapper });

    act(() => {
      result.current.mutate(sampleItem);
    });

    await waitFor(() => {
      expect(queryClient.getQueryData(queryKeys.handoffs.open())).toEqual([]);
      expect(
        queryClient.getQueryData<HandoffItemRow[]>(
          queryKeys.handoffs.completedByDate(today),
        ),
      ).toHaveLength(1);
    });

    act(() => {
      rejectRequest(new Error("Server error"));
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(queryClient.getQueryData(queryKeys.handoffs.open())).toEqual([sampleItem]);
    expect(
      queryClient.getQueryData(queryKeys.handoffs.completedByDate(today)),
    ).toEqual([]);
  });
});
