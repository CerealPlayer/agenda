import {
  BookMarked,
  Calendar,
  FolderKanban,
  Lightbulb,
  LogOut,
  Plus,
  Sun,
  WifiOff,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useNavigate } from "react-router";
import { QuickCapture, type CaptureMode } from "~/components/quick-capture";
import { useIdeas } from "~/hooks/use-ideas";
import { useStreams } from "~/hooks/use-streams";
import { useAuth } from "~/lib/auth";
import { useOnlineStatus } from "~/lib/online-status";

export interface ShellOutletContext {
  openQuickCapture: (mode?: CaptureMode, defaultStreamId?: string | null) => void;
}

export default function ProtectedLayout() {
  const { user, loading, signOut } = useAuth();
  const { isOnline, offlineWriteMessage } = useOnlineStatus();
  const navigate = useNavigate();

  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureMode, setCaptureMode] = useState<CaptureMode>("idea");
  const [captureStreamId, setCaptureStreamId] = useState<string | null>(null);

  const isAuthenticated = Boolean(user);
  const streamsQuery = useStreams(isAuthenticated);
  const ideasQuery = useIdeas(isAuthenticated);

  const unassignedIdeasCount = (ideasQuery.data ?? []).filter(
    (idea) => idea.status === "inbox" && idea.stream_id === null,
  ).length;

  useEffect(() => {
    if (!isAuthenticated) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCaptureMode("idea");
        setCaptureStreamId(null);
        setCaptureOpen(true);
        return;
      }

      if (e.altKey && e.key.toLowerCase() === "n" && !isEditable) {
        e.preventDefault();
        setCaptureMode("idea");
        setCaptureStreamId(null);
        setCaptureOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isAuthenticated]);

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas text-ink-muted">
        <span className="text-sm">Loading workspace...</span>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  function openQuickCapture(
    mode: CaptureMode = "idea",
    defaultStreamId: string | null = null,
  ) {
    setCaptureMode(mode);
    setCaptureStreamId(defaultStreamId);
    setCaptureOpen(true);
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  const desktopNavItems = [
    { to: "/", label: "Today", icon: Sun, end: true },
    { to: "/projects", label: "Projects", icon: FolderKanban, end: false },
    {
      to: "/ideas",
      label: "Ideas",
      icon: Lightbulb,
      end: false,
      badge: unassignedIdeasCount > 0 ? unassignedIdeasCount : undefined,
    },
    { to: "/calendar", label: "Calendar", icon: Calendar, end: false },
  ];

  const mobileNavItems = [
    { to: "/", label: "Today", icon: Sun, end: true },
    { to: "/projects", label: "Projects", icon: FolderKanban, end: false },
    { to: "/calendar", label: "Calendar", icon: Calendar, end: false },
  ];

  return (
    <div className="min-h-dvh bg-canvas text-ink overflow-x-hidden">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border-warm bg-surface md:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white">
            <BookMarked className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-semibold leading-none tracking-tight text-ink">
              Agenda
            </p>
            <p className="mt-1 text-xs text-ink-muted">Personal Diary</p>
          </div>
        </div>

        <div className="px-4 pb-4">
          <button
            type="button"
            data-testid="desktop-quick-capture"
            onClick={() => openQuickCapture("idea", null)}
            className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-accent px-3.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
          >
            <span className="flex items-center gap-2">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Quick Capture
            </span>
            <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-medium">
              Ctrl+K
            </kbd>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Main navigation">
          {desktopNavItems.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              data-testid={to === "/ideas" ? "desktop-nav-ideas" : undefined}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center justify-between rounded-xl px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:bg-canvas hover:text-ink"
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </span>
              {badge !== undefined && (
                <span className="rounded-full bg-carry-bg px-2 py-0.5 text-xs font-semibold text-carry-ink">
                  {badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border-warm p-4 space-y-3">
          {!isOnline && (
            <div className="flex items-center gap-2 rounded-lg bg-carry-bg px-2.5 py-1.5 text-xs font-medium text-carry-ink">
              <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Offline (read-only)</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span
              className="truncate text-xs text-ink-muted"
              title={user.email ?? undefined}
            >
              {user.email}
            </span>
            <button
              type="button"
              data-testid="desktop-sign-out"
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-ink-muted hover:bg-canvas hover:text-ink"
              aria-label="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile sticky top header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border-warm bg-surface/95 px-4 py-2 backdrop-blur pt-safe md:hidden">
        <Link to="/" className="flex min-h-[44px] items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">
            <BookMarked className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-base font-semibold tracking-tight text-ink">
            Agenda
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <Link
            to="/ideas"
            data-testid="mobile-header-ideas"
            aria-label="Ideas Inbox"
            className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <Lightbulb className="h-5 w-5" aria-hidden="true" />
            {unassignedIdeasCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-carry-ink px-1 text-[10px] font-semibold text-white">
                {unassignedIdeasCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            data-testid="mobile-sign-out"
            onClick={() => void handleSignOut()}
            aria-label="Sign Out"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main content area */}
      <div className="md:pl-60">
        {!isOnline && (
          <div
            role="status"
            data-testid="offline-banner"
            className="sticky top-0 z-20 flex items-center justify-center gap-2 border-b border-amber-200 bg-carry-bg px-4 py-2 text-xs font-medium text-carry-ink sm:text-sm"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{offlineWriteMessage}</span>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 md:pb-12 md:pt-8">
          <Outlet
            context={
              { openQuickCapture } satisfies ShellOutletContext
            }
          />
        </main>
      </div>

      {/* Mobile floating Quick Capture FAB */}
      <button
        type="button"
        data-testid="mobile-quick-capture-fab"
        onClick={() => openQuickCapture("idea", null)}
        aria-label="Quick Capture"
        className="fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-lg transition-transform active:scale-95 hover:bg-accent-hover md:hidden"
        style={{ bottom: "calc(5rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <Plus className="h-6 w-6" aria-hidden="true" />
      </button>

      {/* Mobile fixed bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border-warm bg-surface/95 backdrop-blur pb-safe md:hidden"
      >
        <div className="grid grid-cols-3">
          {mobileNavItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                  isActive ? "text-accent" : "text-ink-muted hover:text-ink"
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <QuickCapture
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        streams={streamsQuery.data ?? []}
        initialMode={captureMode}
        defaultStreamId={captureStreamId}
      />
    </div>
  );
}
