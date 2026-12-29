import type { SupabaseClient } from "@supabase/supabase-js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MissingConfigScreen } from "~/components/missing-config-screen";
import { AuthProvider, useAuth } from "./auth";
import type { Database } from "./database.types";
import { QUERY_CACHE_STORAGE_KEY } from "./query-client";
import { getMissingSupabaseEnvVars } from "./supabase";

function SignOutHarness() {
  const { signOut, user, loading } = useAuth();
  if (loading) return <div>Loading</div>;
  return (
    <div>
      <span>{user ? user.email : "signed-out"}</span>
      <button type="button" onClick={() => void signOut()}>
        Sign Out
      </button>
    </div>
  );
}

describe("auth and configuration safety", () => {
  it("detects missing Supabase environment variables cleanly", () => {
    expect(getMissingSupabaseEnvVars({ VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" })).toEqual([
      "VITE_SUPABASE_URL",
      "VITE_SUPABASE_ANON_KEY",
    ]);
    expect(
      getMissingSupabaseEnvVars({
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "   ",
      }),
    ).toEqual(["VITE_SUPABASE_ANON_KEY"]);
    expect(
      getMissingSupabaseEnvVars({
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "anon-key",
      }),
    ).toEqual([]);
  });

  it("renders MissingConfigScreen naming each missing variable", () => {
    render(
      <MissingConfigScreen
        missingVars={["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY"]}
      />,
    );
    expect(screen.getByText("VITE_SUPABASE_URL")).toBeInTheDocument();
    expect(screen.getByText("VITE_SUPABASE_ANON_KEY")).toBeInTheDocument();
    expect(screen.getByText(/Supabase configuration required/i)).toBeInTheDocument();
  });

  it("clears both QueryClient cache and persisted localStorage cache on sign-out", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(["streams", "list"], [{ id: "s1", name: "Secret" }]);
    window.localStorage.setItem(QUERY_CACHE_STORAGE_KEY, JSON.stringify({ secret: true }));

    const signOutMock = vi.fn().mockResolvedValue({ error: null });
    const mockClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: {
            session: {
              user: { id: "u1", email: "owner@example.com" },
            },
          },
        }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
        signOut: signOutMock,
      },
    } as unknown as SupabaseClient<Database>;

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={mockClient}>
          <SignOutHarness />
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("owner@example.com")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));

    await waitFor(() => {
      expect(signOutMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText("signed-out")).toBeInTheDocument();
    });
    expect(queryClient.getQueryData(["streams", "list"])).toBeUndefined();
    expect(window.localStorage.getItem(QUERY_CACHE_STORAGE_KEY)).toBeNull();
  });
});
