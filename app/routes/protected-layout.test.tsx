import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OFFLINE_WRITE_MESSAGE, OnlineStatusProvider } from "~/lib/online-status";

const signOutMock = vi.fn().mockResolvedValue(undefined);

vi.mock("~/lib/auth", () => ({
  useAuth: () => ({
    user: { id: "u1", email: "owner@example.com" },
    session: { user: { id: "u1", email: "owner@example.com" } },
    loading: false,
    signIn: vi.fn(),
    signOut: signOutMock,
  }),
}));

vi.mock("~/hooks/use-streams", () => ({
  useStreams: () => ({
    data: [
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
    ],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("~/hooks/use-ideas", () => ({
  useIdeas: () => ({
    data: [
      {
        id: "i1",
        user_id: "u1",
        stream_id: null,
        content: "Unassigned idea",
        status: "inbox",
        promoted_handoff_id: null,
        created_at: "2026-12-28T10:00:00Z",
        updated_at: "2026-12-28T10:00:00Z",
      },
    ],
    isLoading: false,
    isError: false,
  }),
  useCreateIdea: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("~/hooks/use-handoffs", () => ({
  useCreateHandoff: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("~/hooks/use-diary", () => ({
  useCreateDiaryEntry: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("~/hooks/use-calendar-events", () => ({
  useCreateCalendarEvent: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import ProtectedLayout from "./protected-layout";

function renderShell() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <OnlineStatusProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route element={<ProtectedLayout />}>
              <Route index element={<div>Today content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </OnlineStatusProvider>
    </QueryClientProvider>,
  );
}

describe("ProtectedLayout shell", () => {
  beforeEach(() => {
    signOutMock.mockClear();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  it("renders desktop sidebar nav, mobile bottom nav, and Sign Out controls", () => {
    renderShell();

    const desktopNav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(desktopNav).toHaveTextContent("Today");
    expect(desktopNav).toHaveTextContent("Projects");
    expect(desktopNav).toHaveTextContent("Ideas");
    expect(desktopNav).toHaveTextContent("Calendar");

    const mobileNav = screen.getByRole("navigation", { name: "Mobile navigation" });
    expect(mobileNav).toHaveTextContent("Today");
    expect(mobileNav).toHaveTextContent("Projects");
    expect(mobileNav).toHaveTextContent("Calendar");

    expect(screen.getAllByRole("button", { name: "Sign Out" }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Today content")).toBeInTheDocument();
  });

  it("opens Quick Capture on Ctrl+K defaulting to Idea/General Inbox and closes on Escape", () => {
    renderShell();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    expect(screen.getByRole("dialog", { name: "Quick Capture" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Idea" })).toHaveAttribute("aria-selected", "true");
    const streamSelect = screen.getByLabelText(/Link to project/i) as HTMLSelectElement;
    expect(streamSelect.value).toBe("");
    expect(streamSelect).toHaveTextContent("General Inbox (unassigned)");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Quick Capture" })).not.toBeInTheDocument();
  });

  it("displays the offline banner and disables Quick Capture saves when offline", () => {
    renderShell();

    act(() => {
      Object.defineProperty(window.navigator, "onLine", {
        configurable: true,
        value: false,
      });
      window.dispatchEvent(new Event("offline"));
    });

    expect(screen.getByRole("status")).toHaveTextContent(OFFLINE_WRITE_MESSAGE);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("button", { name: "Save idea" })).toBeDisabled();
  });
});
