# Design

## Context

`E:\dev\agenda` is a greenfield repository with local tooling Node `v26.13.0`, npm `11.20.0`, and Git `2.56.1`. See [proposal.md](./proposal.md) for product motivation and scope. Requirements are specified across the six capability deltas under `specs/`.

Key constraints shaping the architecture:
- Single personal owner accessing from both PC browsers and an installed mobile PWA (Android/iOS).
- Zero self-managed servers: static SPA hosting on Netlify + managed Supabase (Postgres + Auth + RLS).
- Online-first v1: cached reads while offline, no offline write/sync queue, no recurring events, no push notifications.

## Goals / Non-Goals

**Goals:**
- Deliver a clean, fast, type-safe SPA with zero server runtime (`ssr: false`) publishing static artifacts to `build/client`.
- Guarantee strict per-user data isolation in Postgres via RLS and zero public signup surfaces.
- Eliminate timezone day-shift bugs on daily logs, handoff origin/resolution dates, and calendar events using civil `DATE` / `TIME` columns.
- Make cross-view state updates instant and reliable via TanStack Query cache keys, optimistic mutations with rollback, and atomic RPC promotion.
- Support installable PWA usage across desktop and mobile with safe offline read-only browsing.

**Non-Goals:**
- IndexedDB offline mutation/sync queues or CRDT conflict resolution.
- Recurring event expansion rules (`RRULE`), push notification infrastructure (VAPID / Edge Functions / cron), or third-party calendar sync.
- Multi-tenant collaboration, sharing links, or server-side rendering.
- Rich WYSIWYG block editors or file/media attachments in v1.

## Decisions

### 1. Frontend Stack: React Router v7 Framework Mode (`ssr: false`) + Vite + Tailwind CSS v4
- **Choice**: React Router v7 configured in SPA mode (`ssr: false` in `react-router.config.ts`), React 19, TypeScript, Vite, Tailwind CSS v4, `lucide-react` icons, and `react-markdown`.
- **Route map**:
  - `/login` — unauthenticated email/password login (no signup UI).
  - `/` — Today view (Gap-Proof Pending Pickup, Upcoming 7-day Events strip, Daily Diary Log, Completed on Date, date navigation, End-of-Day Wrap-Up).
  - `/projects` — Streams overview (`project` + `activity`) with kind/status filters, counts, and derived `last_touched` pulse; includes quick access to the Ideas Inbox view/tab.
  - `/projects/:streamId` — Unified stream detail timeline with inline pre-linked creation.
  - `/ideas` — Dedicated filterable Ideas Inbox (`Unassigned Inbox`, `All Active`, `Archived`) reachable from navigation and `/projects`.
  - `/calendar` — Responsive month grid + Selected Day & Upcoming Agenda panel.
- **Why over alternatives**: React Router v7 SPA mode provides typed route modules and clean nested layouts (one protected shell with persistent Quick Capture and nav) while emitting a pure static `build/client/` directory ideal for Netlify. Next.js or SSR adds unnecessary server complexity for a single-user private app.

### 2. Backend & Security: Direct Supabase Client + Single-User Auth + RLS
- **Choice**: Communicate exclusively via `@supabase/supabase-js` using `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, typed against `app/lib/database.types.ts`. The single owner account is provisioned in Supabase Dashboard and public sign-ups are disabled in Supabase Auth settings.
- **Auth boot flow**: Validate env vars before creating the client; if either is missing, render a dedicated setup error screen instead of throwing at module load. On sign-out, call `supabase.auth.signOut()`, clear the TanStack Query in-memory cache, and purge any persisted cache entry from `localStorage`.
- **Why over alternatives**: A custom Express/Fastify proxy would duplicate Auth and CRUD logic with extra hosting to maintain. Because the client holds only the anon key + user JWT and every table enforces RLS (`auth.uid() = user_id`), direct browser-to-Supabase access is safe and zero-ops.

### 3. Normalized 5-Table Schema with Civil Dates (`DATE` / `TIME`)
- **Tables** (in `supabase/migrations/0001_initial_schema.sql`):
  - `streams(id uuid PK, user_id uuid DEFAULT auth.uid(), name text NOT NULL, kind text CHECK ('project','activity'), color text NOT NULL, status text CHECK ('active','paused','archived') DEFAULT 'active', description text, sort_order int DEFAULT 0, created_at timestamptz, updated_at timestamptz)`
  - `handoff_items(id uuid PK, user_id uuid DEFAULT auth.uid(), stream_id uuid NULL REFERENCES streams(id) ON DELETE SET NULL, content text NOT NULL, status text CHECK ('open','done','dismissed') DEFAULT 'open', origin_date date NOT NULL, resolved_at timestamptz NULL, resolved_date date NULL, sort_order int DEFAULT 0, created_at timestamptz, updated_at timestamptz)`
  - `ideas(id uuid PK, user_id uuid DEFAULT auth.uid(), stream_id uuid NULL REFERENCES streams(id) ON DELETE SET NULL, content text NOT NULL, status text CHECK ('inbox','promoted','archived') DEFAULT 'inbox', promoted_handoff_id uuid NULL REFERENCES handoff_items(id) ON DELETE SET NULL, created_at timestamptz, updated_at timestamptz)`
  - `diary_entries(id uuid PK, user_id uuid DEFAULT auth.uid(), stream_id uuid NULL REFERENCES streams(id) ON DELETE SET NULL, entry_date date NOT NULL, content text NOT NULL, created_at timestamptz, updated_at timestamptz)`
  - `calendar_events(id uuid PK, user_id uuid DEFAULT auth.uid(), stream_id uuid NULL REFERENCES streams(id) ON DELETE SET NULL, title text NOT NULL, notes text, event_date date NOT NULL, all_day boolean NOT NULL DEFAULT true, start_time time NULL, end_time time NULL, created_at timestamptz, updated_at timestamptz)`
- **Constraints & Indexes**:
  - `CHECK` constraint on `calendar_events`: when `all_day = true`, `start_time IS NULL AND end_time IS NULL`; when `all_day = false` and both times are present, `end_time >= start_time`.
  - Composite indexes: `(user_id, status, sort_order)` on `handoff_items`, `(user_id, resolved_date)` on `handoff_items`, `(user_id, status, created_at DESC)` on `ideas`, `(user_id, entry_date, created_at)` on `diary_entries`, `(user_id, event_date, all_day DESC, start_time)` on `calendar_events`, and `(user_id, stream_id)` on each linked table.
  - Shared `set_updated_at()` `BEFORE UPDATE` trigger on all 5 tables.
  - RLS enabled on all 5 tables with `FOR ALL` or explicit `SELECT`/`INSERT`/`UPDATE`/`DELETE` policies enforcing `auth.uid() = user_id` in both `USING` and `WITH CHECK`.
- **Civil-date rationale**: Storing `origin_date`, `resolved_date`, `entry_date`, and `event_date` as Postgres `DATE` (and `YYYY-MM-DD` strings in JS/TS via `app/lib/dates.ts`) completely prevents UTC-to-local midnight conversions from shifting an event or diary entry onto the previous or next day. `created_at`/`updated_at`/`resolved_at` remain `timestamptz` for exact ordering and timestamps.
- **Derived `last_touched` pulse**: Computed on the client from loaded stream-linked records (max date across diary entries, handoff origin/resolved dates, ideas, and stream creation) rather than denormalizing a fragile cached timestamp column in v1.
- **Why over alternatives**: Combining handoffs, ideas, and diary logs into a single polymorphic `items` table would blur status lifecycles and complicate constraints/indexes. Five small purpose-built tables keep queries readable and strictly typed.

### 4. Atomic Idea-to-Handoff Promotion via `SECURITY INVOKER` RPC
- **Choice**: Define `promote_idea_to_handoff(p_idea_id uuid, p_origin_date date)` in `0001_initial_schema.sql` as a `SECURITY INVOKER` PL/pgSQL function that:
  1. Locks the target `ideas` row (`FOR UPDATE`) and verifies `status = 'inbox'` (raises a clear exception otherwise).
  2. Inserts a new `handoff_items` row copying `content` and `stream_id`, setting `status = 'open'`, `origin_date = p_origin_date`, and `sort_order` placed cleanly at the end of the open queue.
  3. Updates the idea to `status = 'promoted'`, `promoted_handoff_id = new_handoff_id`.
  4. Returns the created `handoff_item` row.
- **Why over alternatives**: Two separate client-side REST calls (insert handoff, then update idea) can leave orphaned or duplicated handoffs if the second call fails on mobile cellular. Because the function is `SECURITY INVOKER`, Postgres automatically enforces the caller's RLS policies on both tables inside a single transaction.

### 5. TanStack Query Data Layer & Read Persistence
- **Choice**: Centralize query keys in `app/lib/query-keys.ts` (`streams`, `handoffs`, `ideas`, `diary`, `events`) and wrap Supabase calls in domain hooks (`app/hooks/use-*.ts`).
  - Optimistic updates with `onMutate` snapshot and `onError` rollback for high-frequency actions (check off handoff item, dismiss handoff item, reorder).
  - Scoped invalidations after mutations (e.g., promoting an idea invalidates `ideas`, `handoffs`, and `streams` summary queries).
  - Persist TanStack Query read cache to `localStorage` via `@tanstack/react-query-persist-client` + `@tanstack/query-sync-storage-persister` (keyed by app version, max age 7 days, wiped on sign-out) so offline launches render recent data immediately.
- **Online-first write guard**: A `useOnlineStatus` hook listens to `online`/`offline` events (initialized from `navigator.onLine`). When offline, the shell displays a persistent banner and mutation actions stay disabled/guarded with clear messaging; when connectivity returns, `queryClient.invalidateQueries()` refreshes fresh state.

### 6. Online-First PWA & Netlify Configuration
- **Choice**: Configure `vite-plugin-pwa` with `registerType: 'autoUpdate'`, Workbox precaching of built static assets in `build/client/`, `manifest` (`name`, `short_name`, `display: 'standalone'`, `start_url: '/'`, `theme_color`, `background_color`, and 192px/512px/maskable PNG icons in `public/icons/`), plus `apple-touch-icon` and mobile web app meta tags in `app/root.tsx`.
- **Netlify config (`netlify.toml`)**:
  - `[build]`: `command = "npm run build"`, `publish = "build/client"`.
  - Redirect: `/* -> /index.html` (`status = 200`).
  - Headers: `Cache-Control: public, max-age=0, must-revalidate` for `/index.html`, `/sw.js`, and `/manifest.webmanifest`; `Cache-Control: public, max-age=31536000, immutable` for `/assets/*`.
- **Why over alternatives**: Hand-rolled service workers are error-prone for cache busting and SPA navigation fallback. `vite-plugin-pwa` integrates directly with Vite and emits Workbox precache manifests automatically.

### 7. Safe Markdown Rendering
- **Choice**: Render `diary_entries.content` with `react-markdown` without `rehype-raw`, keeping raw HTML escaped/ignored by default.
- **Why over alternatives**: Plain `dangerouslySetInnerHTML` with a regex or parser risks XSS; `react-markdown` safely renders headings, bold/italic, lists, code blocks, and links via React elements.

### 8. Responsive Shell & Ergonomics
- **Mobile (`< 768px`)**: Fixed bottom navigation bar (`Today`, `Projects`, `Calendar`) with `pb-[env(safe-area-inset-bottom)]`, `min-h-[44px]` touch targets, and a floating Quick Capture action button placed cleanly above the bottom nav. Ideas Inbox is accessible from the header/Projects view so bottom navigation stays uncluttered at 3 primary items matching the core mental model.
- **Desktop (`>= 768px`)**: Left sidebar with `Today`, `Projects`, `Ideas`, `Calendar`, a prominent `Quick Capture` button (`Cmd/Ctrl+K` or `Alt+N` hint), and `Sign Out`.

## Risks / Trade-offs

- **`vite-plugin-pwa` + `@react-router/dev/vite` client output mismatch** → Verify during build that `build/client/manifest.webmanifest` and `build/client/sw.js` are actually emitted and precache the generated client chunks (not missing SSR manifests); if the Vite plugin skips React Router's client sub-build, fall back to a static `public/manifest.webmanifest` plus a `workbox-build` post-build step targeting `build/client`.
- **iOS Safari PWA quirks (safe-area insets, storage eviction, cached HTML)** → Include `viewport-fit=cover`, `apple-touch-icon`, `apple-mobile-web-app-capable`, explicit `must-revalidate` headers on `index.html`/`sw.js`, and graceful fallback to login/refetch if `localStorage` is evicted by iOS.
- **Supabase free-tier project pausing after 7 days of inactivity** → Document this operational caveat in `README.md` (normal daily use prevents pausing; pausing can be restored from the Supabase Dashboard).
- **Single-user security relies on Auth dashboard configuration** → Even though the UI omits sign-up, Supabase allows API sign-ups unless explicitly disabled in the Dashboard; highlight disabling public sign-ups as a mandatory setup step in `README.md`.
- **Civil date parsing pitfalls in JavaScript (`new Date('2026-12-28')` parses as UTC)** → Centralize all civil date arithmetic, comparisons, and display formatting in `app/lib/dates.ts` using explicit `(year, month, day)` integer helpers backed by unit tests.

## Migration Plan

1. Create a Supabase project, run `supabase/migrations/0001_initial_schema.sql` in the SQL Editor (or via Supabase CLI).
2. Create the single personal user in **Supabase Auth → Users**, then disable **Allow new users to sign up** in Auth settings.
3. Configure `.env` locally (copying from `.env.example`) and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify Site Settings.
4. Connect the repository to Netlify (using `netlify.toml`) and deploy. Verify HTTPS, `/login`, deep-link refresh, manifest, and service worker registration on both desktop and mobile.
5. **Rollback**: Since this is a greenfield app, rollback consists of redeploying a previous Netlify build or dropping the 5 schema tables + RPC in Supabase.

## Open Questions

_(None — all scope-shaping decisions are settled for v1.)_
