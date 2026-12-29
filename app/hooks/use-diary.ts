import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOnlineStatus } from "~/lib/online-status";
import { queryKeys } from "~/lib/query-keys";
import { requireSupabase } from "~/lib/supabase";

export function useDiaryEntriesByDate(date: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.diary.byDate(date),
    enabled,
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("diary_entries")
        .select("*")
        .eq("entry_date", date)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useStreamDiaryEntries(streamId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.diary.byStream(streamId),
    enabled: enabled && Boolean(streamId),
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("diary_entries")
        .select("*")
        .eq("stream_id", streamId)
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateDiaryEntry() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: {
      content: string;
      entry_date: string;
      stream_id?: string | null;
    }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const content = input.content.trim();
      if (!content) throw new Error("Diary entry cannot be empty.");

      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("diary_entries")
        .insert({
          content,
          entry_date: input.entry_date,
          stream_id: input.stream_id || null,
        })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.diary.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function useUpdateDiaryEntry() {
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
      if (!content) throw new Error("Diary entry cannot be empty.");

      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("diary_entries")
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
      void queryClient.invalidateQueries({ queryKey: queryKeys.diary.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function useDeleteDiaryEntry() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const supabase = requireSupabase();
      const { error } = await supabase.from("diary_entries").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.diary.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}
