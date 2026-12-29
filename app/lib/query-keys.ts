export const queryKeys = {
  streams: {
    all: ["streams"] as const,
    list: () => ["streams", "list"] as const,
    detail: (streamId: string) => ["streams", "detail", streamId] as const,
    pulse: () => ["streams", "pulse"] as const,
  },
  handoffs: {
    all: ["handoffs"] as const,
    open: () => ["handoffs", "open"] as const,
    completedByDate: (date: string) => ["handoffs", "completed", date] as const,
    byStream: (streamId: string) => ["handoffs", "stream", streamId] as const,
  },
  ideas: {
    all: ["ideas"] as const,
    list: () => ["ideas", "list"] as const,
    byStream: (streamId: string) => ["ideas", "stream", streamId] as const,
  },
  diary: {
    all: ["diary"] as const,
    byDate: (date: string) => ["diary", "date", date] as const,
    byStream: (streamId: string) => ["diary", "stream", streamId] as const,
  },
  events: {
    all: ["events"] as const,
    range: (startDate: string, endDate: string) =>
      ["events", "range", startDate, endDate] as const,
    upcoming: (fromDate: string) => ["events", "upcoming", fromDate] as const,
    upcomingWindow: (startDate: string, endDate: string) =>
      ["events", "window", startDate, endDate] as const,
    byStream: (streamId: string, fromDate: string) =>
      ["events", "stream", streamId, fromDate] as const,
  },
};
