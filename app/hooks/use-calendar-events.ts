import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  compareCalendarEvents,
  normalizeTimeHHMM,
  validateEventTimes,
} from "~/lib/dates";
import { useOnlineStatus } from "~/lib/online-status";
import { queryKeys } from "~/lib/query-keys";
import { requireSupabase } from "~/lib/supabase";

export interface CalendarEventInput {
  title: string;
  event_date: string;
  all_day: boolean;
  start_time: string | null;
  end_time: string | null;
  stream_id: string | null;
  notes: string | null;
}

function normalizeEventInput(input: CalendarEventInput): CalendarEventInput {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Event title is required.");
  }
  const timeError = validateEventTimes(
    input.all_day,
    input.start_time,
    input.end_time,
  );
  if (timeError) {
    throw new Error(timeError);
  }
  return {
    title,
    event_date: input.event_date,
    all_day: input.all_day,
    start_time: input.all_day ? null : normalizeTimeHHMM(input.start_time),
    end_time: input.all_day ? null : normalizeTimeHHMM(input.end_time),
    stream_id: input.stream_id || null,
    notes: input.notes?.trim() || null,
  };
}

export function useEventsInRange(
  startDate: string,
  endDate: string,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.events.range(startDate, endDate),
    enabled,
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("calendar_events")
        .select("*")
        .gte("event_date", startDate)
        .lte("event_date", endDate);
      if (error) throw error;
      return [...data].sort(compareCalendarEvents);
    },
  });
}

export function useUpcomingEventsWindow(
  startDate: string,
  endDate: string,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.events.upcomingWindow(startDate, endDate),
    enabled,
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("calendar_events")
        .select("*")
        .gte("event_date", startDate)
        .lte("event_date", endDate);
      if (error) throw error;
      return [...data].sort(compareCalendarEvents);
    },
  });
}

export function useUpcomingEvents(fromDate: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.events.upcoming(fromDate),
    enabled,
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("calendar_events")
        .select("*")
        .gte("event_date", fromDate)
        .limit(50);
      if (error) throw error;
      return [...data].sort(compareCalendarEvents);
    },
  });
}

export function useStreamUpcomingEvents(
  streamId: string,
  fromDate: string,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.events.byStream(streamId, fromDate),
    enabled: enabled && Boolean(streamId),
    queryFn: async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("calendar_events")
        .select("*")
        .eq("stream_id", streamId)
        .gte("event_date", fromDate);
      if (error) throw error;
      return [...data].sort(compareCalendarEvents);
    },
  });
}

export function useCreateCalendarEvent() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: CalendarEventInput) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const normalized = normalizeEventInput(input);
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("calendar_events")
        .insert(normalized)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}

export function useUpdateCalendarEvent() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (input: CalendarEventInput & { id: string }) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const normalized = normalizeEventInput(input);
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("calendar_events")
        .update(normalized)
        .eq("id", input.id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}

export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!isOnline) throw new Error(offlineWriteMessage);
      const supabase = requireSupabase();
      const { error } = await supabase
        .from("calendar_events")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}
