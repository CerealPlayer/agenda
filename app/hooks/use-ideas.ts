import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { IdeaStatus } from "~/lib/database.types";
import { getLocalToday } from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";
import { queryKeys } from "~/lib/query-keys";
import { requireSupabase } from "~/lib/supabase";

export function useIdeas(enabled = true) {
  return useQuery({
    queryKey: queryKeys.ideas.list(),
    enabled,
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("ideas")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useStreamIdeas(streamId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.ideas.byStream(streamId),
    enabled: enabled && Boolean(streamId),
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("ideas")
        .select("*")
        .eq("stream_id", streamId)
        .eq("status", "inbox")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateIdea() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: { content: string; stream_id?: string | null }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const content = input.content.trim();
      if (!content) throw new Error("Idea text cannot be empty.");

      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("ideas")
        .insert({
          content,
          stream_id: input.stream_id || null,
          status: "inbox",
        })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ideas.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function useUpdateIdea() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: {
      id: string;
      content?: string;
      stream_id?: string | null;
      status?: IdeaStatus;
    }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const patch: {
        content?: string;
        stream_id?: string | null;
        status?: IdeaStatus;
      } = {};
      if (input.content !== undefined) {
        const trimmed = input.content.trim();
        if (!trimmed) throw new Error("Idea text cannot be empty.");
        patch.content = trimmed;
      }
      if (input.stream_id !== undefined) {
        patch.stream_id = input.stream_id || null;
      }
      if (input.status !== undefined) {
        patch.status = input.status;
      }

      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("ideas")
        .update(patch)
        .eq("id", input.id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ideas.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function useDeleteIdea() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const supabase = requireSupabase();
      const { error } = await supabase.from("ideas").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ideas.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}

export function usePromoteIdeaToHandoff() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (ideaId: string) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const supabase = requireSupabase();
      const { data, error } = await supabase.rpc("promote_idea_to_handoff", {
        p_idea_id: ideaId,
        p_origin_date: getLocalToday(),
      });
      if (error) throw error;
      return data;
    },
    onSettled: () => {
      // Invalidate on both success and failure so already-promoted ideas refresh cleanly.
      void queryClient.invalidateQueries({ queryKey: queryKeys.ideas.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.handoffs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.streams.pulse() });
    },
  });
}
