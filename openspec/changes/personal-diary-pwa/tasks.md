# Tasks

## 1. Project Scaffold, Tooling, and Netlify Config

- [x] 1.1 Initialize the React Router v7 SPA project (`ssr: false` in `react-router.config.ts`) with React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query v5 (`@tanstack/react-query`, `@tanstack/react-query-persist-client`, `@tanstack/query-sync-storage-persister`), `@supabase/supabase-js`, `lucide-react`, `react-markdown`, and Vitest, and verify `npm install` completes cleanly and `package.json` defines `dev`, `build`, `typecheck`, and `test` scripts.
- [x] 1.2 Add `netlify.toml` (publishing `build/client`, `/* -> /index.html` 200 SPA redirect, revalidation headers for `/index.html`, `/sw.js`, `/manifest.webmanifest`, immutable caching for `/assets/*`), `.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), and `.gitignore`, and verify all three files are present with exact variable names and redirect rules.
- [x] 1.3 Write `README.md` documenting local dev setup, applying `supabase/migrations/0001_initial_schema.sql`, creating the personal user, disabling public sign-ups in Supabase Auth, Netlify env vars/deployment, and the Supabase free-tier inactivity caveat; verify setup steps match the repo scripts and config files.

## 2. Supabase Schema, RLS, and Typed Data Layer

- [x] 2.1 Author `supabase/migrations/0001_initial_schema.sql` defining the 5 tables (`streams`, `handoff_items`, `ideas`, `diary_entries`, `calendar_events`) with civil `DATE`/`TIME` columns, `ON DELETE SET NULL` stream foreign keys, calendar time `CHECK` constraints, composite indexes, `set_updated_at()` triggers, RLS policies (`auth.uid() = user_id` on SELECT/INSERT/UPDATE/DELETE), and the `SECURITY INVOKER` `promote_idea_to_handoff(p_idea_id uuid, p_origin_date date)` RPC; verify SQL syntax, constraints, RLS coverage on all 5 tables, and atomic transaction behavior via review (and against a Supabase instance if configured).
- [x] 2.2 Implement `app/lib/database.types.ts`, `app/lib/supabase.ts` (gracefully reporting missing `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` without throwing at module load), and `app/lib/query-keys.ts`; verify `npm run typecheck` passes.
- [x] 2.3 Implement `app/lib/dates.ts` with timezone-safe civil `YYYY-MM-DD` parsing, local today lookup, day-difference calculations, relative origin-date formatting (`Added today`, `From Fri, Dec 25 (4 days ago)`), month-grid generation, and event sort comparators, and add unit tests in `app/lib/dates.test.ts`; verify `npm run test` passes across DST/timezone boundary cases.

## 3. Authentication, Protected Shell, and Responsive Navigation

- [x] 3.1 Implement `app/lib/auth.tsx` (session listener, sign-in, sign-out wiping TanStack Query in-memory and persisted `localStorage` cache) and the missing-config setup screen component, plus unit tests or component tests confirming missing-env detection and cache wipe on sign-out; verify tests and `npm run typecheck` pass.
- [x] 3.2 Build the `/login` route (email/password only, no sign-up/guest UI, inline auth error display, redirect to `/` on success) and protected layout redirecting unauthenticated users to `/login`; verify route declarations in `app/routes.ts` and clean `npm run typecheck`.
- [x] 3.3 Build the responsive authenticated shell: desktop sidebar (`>= 768px`) with `Today`, `Projects`, `Ideas`, `Calendar`, `Quick Capture`, and `Sign Out`, and mobile bottom bar (`< 768px`) with `Today`, `Projects`, `Calendar`, `env(safe-area-inset-bottom)` padding, and `>= 44px` touch targets, plus global `useOnlineStatus` offline banner and write-guard context; verify no horizontal overflow and clean keyboard/focus behavior in both desktop and mobile viewports during verification.

## 4. Streams Management (Projects and Activities)

- [x] 4.1 Implement `app/hooks/use-streams.ts` with TanStack Query hooks for listing, creating, editing, status-changing (`active`, `paused`, `archived`), deleting streams, and computing open handoff count, active idea count, and derived `last_touched` pulse with tests for pulse/count derivation; verify `npm run test` and `npm run typecheck` pass.
- [x] 4.2 Build `/projects` overview with `kind` (`all`, `project`, `activity`) and `status` (`active` default + `paused`/`archived`) filters, pulse cards linking to `/projects/:streamId`, quick link to `/ideas`, and a create/edit/delete stream modal with blank-name validation and delete confirmation; verify CRUD and filtering behavior against mock or live Supabase state and clean `npm run typecheck`.
- [x] 4.3 Build `/projects/:streamId` unified detail timeline aggregating open and recent completed handoffs, active ideas (with Promote and Archive actions), chronological diary entries, upcoming calendar events, not-found recovery state, and inline pre-linked creation controls; verify `npm run typecheck` passes and linked creation pre-selects `stream_id`.

## 5. Daily Gap-Proof Handoff and Diary View

- [x] 5.1 Implement `app/hooks/use-handoffs.ts` and `app/hooks/use-diary.ts` with TanStack Query queries and mutations, including optimistic updates with rollback on error for completing, dismissing, and reordering `handoff_items`, plus scoped invalidation across `handoffs`, `streams`, and `diary`; verify rollback behavior with a unit test and passing `npm run typecheck`.
- [x] 5.2 Build the `/` Today view components: Gap-Proof Pending Pickup queue (all `status = 'open'` items regardless of gap length, relative origin date badge, stream badge, edit, move up/down reorder, done, dismiss, and calm empty state), Today Upcoming Events strip (next 7 civil days linking to `/calendar`), and Completed on Date section (`resolved_date = selectedDate`); verify multi-day gap rendering and `npm run typecheck`.
- [x] 5.3 Implement Daily Diary Log (add/edit/delete entries for `selectedDate`, optional stream tag, safe Markdown rendering via `react-markdown` without `rehype-raw`), Previous/Today/Next/date-picker navigation preserving the open Pickup queue on Today, and the End-of-Day Wrap-Up panel (closing reflection + queued handoff items), plus a test verifying raw `<script>`/HTML tags are neutralized when rendered; verify `npm run test` and `npm run typecheck` pass.

## 6. Mid-Day Quick Capture and Ideas Inbox

- [x] 6.1 Implement `app/hooks/use-ideas.ts` with TanStack Query hooks for listing/filtering (`inbox` unassigned, all active, `archived`), creating, editing, reassigning stream, archiving/restoring, deleting, and atomic `promote_idea_to_handoff` RPC promotion (invalidating `ideas`, `handoffs`, and `streams`); verify error handling on already-promoted ideas and `npm run typecheck`.
- [x] 6.2 Build the global Quick Capture modal/sheet (`app/components/quick-capture.tsx`) triggered by mobile FAB, desktop sidebar button, and `Cmd/Ctrl+K` / `Alt+N` shortcuts, defaulting to **Idea** (with optional Stream selector defaulting to General Inbox) and mode tabs for **Pending Handoff**, **Diary Note**, and **Calendar Event**, closing cleanly on Escape/Cancel; verify `npm run typecheck` passes and capture works from any authenticated route.
- [x] 6.3 Build the `/ideas` route with `Unassigned Inbox`, `All Active`, and `Archived` filters, inline edit, stream reassignment, archive/restore, delete confirmation, and one-click Promote to Pending Handoff button; verify `npm run typecheck` passes and promoted items disappear from Inbox and appear in Today's Pending Pickup queue.

## 7. Future Events Calendar

- [x] 7.1 Implement `app/hooks/use-calendar-events.ts` for querying events by month range, upcoming 7-day window, and stream ID, plus CRUD mutations enforcing civil `event_date` strings and `all_day`/`start_time`/`end_time` validation (`end_time >= start_time`); verify `npm run typecheck` passes and date sorting comparator tests pass.
- [x] 7.2 Build the `/calendar` route with a responsive month grid (Previous/Today/Next Month controls, colored stream dot indicators per day cell), Selected Day event list with pre-filled Add Event action, Upcoming Agenda panel, and Event Create/Edit/Delete modal; verify `npm run typecheck` passes and all-day events never shift dates across timezones.

## 8. Online-First PWA and End-to-End Verification

- [x] 8.1 Add PWA icons (`public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png`), mobile/Apple meta tags in `app/root.tsx`, `vite-plugin-pwa` (`registerType: 'autoUpdate'`, `display: 'standalone'`, Workbox precaching of `build/client/`), and `localStorage` TanStack Query read persistence in `app/root.tsx` (cleared on sign-out); verify `vite-plugin-pwa` emits `build/client/manifest.webmanifest` and `build/client/sw.js` (or apply the `workbox-build` fallback documented in `design.md` if needed).
- [x] 8.2 Run `npm run typecheck`, `npm run test`, and `npm run build` and verify zero errors, confirming `build/client/index.html`, `build/client/manifest.webmanifest`, and `build/client/sw.js` all exist in `build/client/`.
- [x] 8.3 Perform a smoke check of the built SPA via `vite preview` (or Netlify dev/local server) on desktop (`>= 1280px`) and mobile (`390x844`) viewports checking missing-config error screen (when env vars unset), `/login` layout, responsive nav transitions, and zero console/runtime errors; record any manual Supabase-connected checks (RLS, RPC promotion, PWA install on phone, offline banner/read-only mode) clearly in the handoff summary.

## Workflow follow-up

- After user review and approval of the plan, start implementation with `/openspec-apply-change`.
- Archive the change once implementation and live Supabase/Netlify verification are complete.
