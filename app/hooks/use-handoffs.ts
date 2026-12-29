import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { HandoffItemRow } from "~/lib/database.types";
import { getLocalToday } from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";
import { queryKeys } from "~/lib/query-keys";
import { requireSupabase } from "~/lib/supabase";

export function useOpenHandoffs(enabled = true) {
  return useQuery({
    queryKey: queryKeys.handoffs.open(),
    enabled,
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("handoff_items")
        .select("*")
        .eq("status", "open")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useCompletedHandoffsByDate(date: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.handoffs.completedByDate(date),
    enabled,
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("handoff_items")
        .select("*")
        .eq("status", "done")
        .eq("resolved_date", date)
        .order("resolved_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useStreamHandoffs(streamId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.handoffs.byStream(streamId),
    enabled: enabled && Boolean(streamId),
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("handoff_items")
        .select("*")
        .eq("stream_id", streamId)
        .in("status", ["open", "done"])
        .order("status", { ascending: false })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateHandoff() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: {
      content: string;
      stream_id?: string | null;
      origin_date?: string;
    }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const content = input.content.trim();
      if (!content) throw new Error("Pending item text cannot be empty.");

      const supabase = requireSupabase();
      const existing =
        queryClient.getQueryData<HandoffItemRow[]>(queryKeys.handoffs.open()) ?? [];
      const nextSort =
        existing.length > 0
          ? Math.max(...existing.map((item) => item.sort_order)) + 1
          : 0;

      const { data, error } = await supabase
        .from("handoff_items")
        .insert({
          content,
          stream_id: input.stream_id || null,
          status: "open",
          origin_date: input.origin_date ?? getLocalToday(),
          sort_order: nextSort,
        })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.handoffs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function useUpdateHandoff() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: {
      id: string;
      content: string;
      stream_id: string | null;
    }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const content = input.content.trim();
      if (!content) throw new Error("Pending item text cannot be empty.");

      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("handoff_items")
        .update({
          content,
          stream_id: input.stream_id || null,
        })
        .eq("id", input.id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.handoffs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function useCompleteHandoff() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (item: HandoffItemRow) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const supabase = requireSupabase();
      const nowIso = new Date().toISOString();
      const resolvedDate = getLocalToday();
      const { data, error } = await supabase
        .from("handoff_items")
        .update({
          status: "done",
          resolved_at: nowIso,
          resolved_date: resolvedDate,
        })
        .eq("id", item.id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onMutate: async (item) => {
      const today = getLocalToday();
      const openKey = queryKeys.handoffs.open();
      const doneKey = queryKeys.handoffs.completedByDate(today);

      await queryClient.cancelQueries({ queryKey: openKey });
      await queryClient.cancelQueries({ queryKey: doneKey });

      const prevOpen = queryClient.getQueryData<HandoffItemRow[]>(openKey);
      const prevDone = queryClient.getQueryData<HandoffItemRow[]>(doneKey);

      if (prevOpen) {
        queryClient.setQueryData<HandoffItemRow[]>(
          openKey,
          prevOpen.filter((row) => row.id !== item.id),
        );
      }

      const optimisticDone: HandoffItemRow = {
        ...item,
        status: "done",
        resolved_at: new Date().toISOString(),
        resolved_date: today,
      };
      queryClient.setQueryData<HandoffItemRow[]>(doneKey, (old) => [
        optimisticDone,
        ...(old ?? []),
      ]);

      return { prevOpen, prevDone, today };
    },
    onError: (_err, _item, context) => {
      if (!context) return;
      if (context.prevOpen !== undefined) {
        queryClient.setQueryData(queryKeys.handoffs.open(), context.prevOpen);
      }
      if (context.prevDone !== undefined) {
        queryClient.setQueryData(
          queryKeys.handoffs.completedByDate(context.today),
          context.prevDone,
        );
      } else {
        queryClient.removeQueries({
          queryKey: queryKeys.handoffs.completedByDate(context.today),
          exact: true,
        });
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.handoffs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function useDismissHandoff() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (item: HandoffItemRow) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("handoff_items")
        .update({
          status: "dismissed",
          resolved_at: null,
          resolved_date: null,
        })
        .eq("id", item.id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onMutate: async (item) => {
      const openKey = queryKeys.handoffs.open();
      await queryClient.cancelQueries({ queryKey: openKey });
      const prevOpen = queryClient.getQueryData<HandoffItemRow[]>(openKey);
      if (prevOpen) {
        queryClient.setQueryData<HandoffItemRow[]>(
          openKey,
          prevOpen.filter((row) => row.id !== item.id),
        );
      }
      return { prevOpen };
    },
    onError: (_err, _item, context) => {
      if (context?.prevOpen !== undefined) {
        queryClient.setQueryData(queryKeys.handoffs.open(), context.prevOpen);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.handoffs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function useReorderHandoff() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: {
      items: HandoffItemRow[];
      fromIndex: number;
      toIndex: number;
    }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const next = [...input.items];
      const [moved] = next.splice(input.fromIndex, 1);
      if (!moved) return;
      next.splice(input.toIndex, 0, moved);

      const supabase = requireSupabase();
      const results = await Promise.all(
        next.map((row, idx) =>
          supabase
            .from("handoff_items")
            .update({ sort_order: idx })
            .eq("id", row.id),
        ),
      );
      const failed = results.find((res) => res.error);
      if (failed?.error) throw failed.error;
    },
    onMutate: async (input) => {
      const openKey = queryKeys.handoffs.open();
      await queryClient.cancelQueries({ queryKey: openKey });
      const prevOpen = queryClient.getQueryData<HandoffItemRow[]>(openKey);
      const next = [...input.items];
      const [moved] = next.splice(input.fromIndex, 1);
      if (moved) {
        next.splice(input.toIndex, 0, moved);
        queryClient.setQueryData<HandoffItemRow[]>(
          openKey,
          next.map((row, idx) => ({ ...row, sort_order: idx })),
        );
      }
      return { prevOpen };
    },
    onError: (_err, _input, context) => {
      if (context?.prevOpen !== undefined) {
        queryClient.setQueryData(queryKeys.handoffs.open(), context.prevOpen);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.handoffs.open() });
    },
  });
}
