import { QueryClientProvider } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useEffect, useState, type ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import "./app.css";
import { MissingConfigScreen } from "./components/missing-config-screen";
import { AuthProvider } from "./lib/auth";
import { OnlineStatusProvider } from "./lib/online-status";
import {
  createAppPersister,
  createAppQueryClient,
  QUERY_CACHE_MAX_AGE_MS,
} from "./lib/query-client";
import {
  isSupabaseConfigured,
  missingSupabaseEnvVars,
} from "./lib/supabase";

export function links() {
  return [
    { rel: "manifest", href: "/manifest.webmanifest" },
    { rel: "icon", type: "image/png", sizes: "192x192", href: "/icons/icon-192.png" },
    { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
  ];
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta name="theme-color" content="#4338ca" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Agenda" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export function HydrateFallback() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas text-ink-muted">
      <span className="text-sm">Loading Agenda...</span>
    </main>
  );
}

export default function App() {
  const [queryClient] = useState(createAppQueryClient);
  const [persister] = useState(createAppPersister);

  useEffect(() => {
    if (
      import.meta.env.PROD &&
      typeof window !== "undefined" &&
      "serviceWorker" in navigator
    ) {
      const register = () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          // Ignore registration errors in restricted contexts.
        });
      };
      if (document.readyState === "complete") {
        register();
      } else {
        window.addEventListener("load", register, { once: true });
        return () => window.removeEventListener("load", register);
      }
    }
    return undefined;
  }, []);

  if (!isSupabaseConfigured) {
    return <MissingConfigScreen missingVars={missingSupabaseEnvVars} />;
  }

  const content = (
    <OnlineStatusProvider>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </OnlineStatusProvider>
  );

  if (persister) {
    return (
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: QUERY_CACHE_MAX_AGE_MS,
          buster: "v1",
        }}
        onSuccess={() => {
          if (typeof navigator === "undefined" || navigator.onLine) {
            void queryClient.invalidateQueries();
          }
        }}
      >
        {content}
      </PersistQueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>{content}</QueryClientProvider>
  );
}

export function ErrorBoundary({ error }: { error: unknown }) {
  let title = "Something went wrong";
  let message = "An unexpected error occurred.";

  if (isRouteErrorResponse(error)) {
    title = `${error.status} ${error.statusText}`;
    message = typeof error.data === "string" ? error.data : message;
  } else if (error instanceof Error) {
    message = error.message;
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-border-warm bg-surface p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-ink">{title}</h1>
        <p className="mt-2 text-sm text-ink-muted">{message}</p>
        <a
          href="/"
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Go to Today
        </a>
      </section>
    </main>
  );
}
