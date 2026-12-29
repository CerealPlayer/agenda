import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type {
  StreamKind,
  StreamRow,
  StreamStatus,
} from "~/lib/database.types";
import { timestampToLocalCivilDate } from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";
import { queryKeys } from "~/lib/query-keys";
import { requireSupabase } from "~/lib/supabase";

export interface StreamMetrics {
  openHandoffCount: number;
  activeIdeaCount: number;
  lastTouchedDate: string | null;
}

export interface PulseHandoffSlice {
  stream_id: string | null;
  status: string;
  origin_date: string;
  resolved_date: string | null;
}

export interface PulseIdeaSlice {
  stream_id: string | null;
  status: string;
  created_at: string;
}

export interface PulseDiarySlice {
  stream_id: string | null;
  entry_date: string;
}

function pickLatestDate(current: string | null, candidate: string | null): string | null {
  if (!candidate) return current;
  if (!current || candidate > current) return candidate;
  return current;
}

export function computeStreamMetrics(
  streams: StreamRow[],
  handoffs: PulseHandoffSlice[],
  ideas: PulseIdeaSlice[],
  diaryEntries: PulseDiarySlice[],
): Record<string, StreamMetrics> {
  const result: Record<string, StreamMetrics> = {};
  for (const stream of streams) {
    result[stream.id] = {
      openHandoffCount: 0,
      activeIdeaCount: 0,
      lastTouchedDate: null,
    };
  }

  for (const h of handoffs) {
    if (!h.stream_id || !result[h.stream_id]) continue;
    const entry = result[h.stream_id];
    if (h.status === "open") {
      entry.openHandoffCount += 1;
    }
    entry.lastTouchedDate = pickLatestDate(entry.lastTouchedDate, h.origin_date);
    entry.lastTouchedDate = pickLatestDate(entry.lastTouchedDate, h.resolved_date);
  }

  for (const idea of ideas) {
    if (!idea.stream_id || !result[idea.stream_id]) continue;
    const entry = result[idea.stream_id];
    if (idea.status === "inbox") {
      entry.activeIdeaCount += 1;
    }
    entry.lastTouchedDate = pickLatestDate(
      entry.lastTouchedDate,
      timestampToLocalCivilDate(idea.created_at),
    );
  }

  for (const diary of diaryEntries) {
    if (!diary.stream_id || !result[diary.stream_id]) continue;
    const entry = result[diary.stream_id];
    entry.lastTouchedDate = pickLatestDate(entry.lastTouchedDate, diary.entry_date);
  }

  return result;
}

export function useStreams(enabled = true) {
  return useQuery({
    queryKey: queryKeys.streams.list(),
    enabled,
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("streams")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useStreamMap(enabled = true): {
  streams: StreamRow[];
  streamById: Map<string, StreamRow>;
  isLoading: boolean;
} {
  const query = useStreams(enabled);
  const streams = query.data ?? [];
  const streamById = new Map<string, StreamRow>();
  for (const stream of streams) {
    streamById.set(stream.id, stream);
  }
  return { streams, streamById, isLoading: query.isLoading };
}

export function useStreamMetrics(streams: StreamRow[], enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.streams.pulse(),
    enabled: enabled && streams.length > 0,
    queryFn: async () => {
      const supabase = requireSupabase();
      const [handoffsRes, ideasRes, diaryRes] = await Promise.all([
        supabase
          .from("handoff_items")
          .select("stream_id, status, origin_date, resolved_date")
          .not("stream_id", "is", null),
        supabase
          .from("ideas")
          .select("stream_id, status, created_at")
          .not("stream_id", "is", null),
        supabase
          .from("diary_entries")
          .select("stream_id, entry_date")
          .not("stream_id", "is", null),
      ]);

      if (handoffsRes.error) throw handoffsRes.error;
      if (ideasRes.error) throw ideasRes.error;
      if (diaryRes.error) throw diaryRes.error;

      return {
        handoffs: handoffsRes.data,
        ideas: ideasRes.data,
        diaryEntries: diaryRes.data,
      };
    },
  });

  const data = useMemo(
    () =>
      computeStreamMetrics(
        streams,
        query.data?.handoffs ?? [],
        query.data?.ideas ?? [],
        query.data?.diaryEntries ?? [],
      ),
    [streams, query.data],
  );

  return { ...query, data };
}

export function useCreateStream() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: {
      name: string;
      kind: StreamKind;
      color: string;
      description?: string | null;
      status?: StreamStatus;
    }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const name = input.name.trim();
      if (!name) throw new Error("Stream name cannot be empty.");

      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("streams")
        .insert({
          name,
          kind: input.kind,
          color: input.color,
          status: input.status ?? "active",
          description: input.description?.trim() || null,
        })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.all });
    },
  });
}

export function useUpdateStream() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: {
      id: string;
      name?: string;
      kind?: StreamKind;
      color?: string;
      status?: StreamStatus;
      description?: string | null;
    }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const patch: {
        name?: string;
        kind?: StreamKind;
        color?: string;
        status?: StreamStatus;
        description?: string | null;
      } = {};
      if (input.name !== undefined) {
        const trimmed = input.name.trim();
        if (!trimmed) throw new Error("Stream name cannot be empty.");
        patch.name = trimmed;
      }
      if (input.kind !== undefined) patch.kind = input.kind;
      if (input.color !== undefined) patch.color = input.color;
      if (input.status !== undefined) patch.status = input.status;
      if (input.description !== undefined) {
        patch.description = input.description?.trim() || null;
      }

      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("streams")
        .update(patch)
        .eq("id", input.id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.all });
    },
  });
}

export function useDeleteStream() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (streamId: string) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const supabase = requireSupabase();
      const { error } = await supabase.from("streams").delete().eq("id", streamId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.handoffs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.ideas.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.diary.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}
