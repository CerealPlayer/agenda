# Proposal

## Why

Managing multiple ongoing projects alongside everyday life activities does not fit well in appointment-grid tools like Google Calendar or in date-buried daily notes. When one or more days pass between active sessions, end-of-day wrap-up notes get lost on an older page instead of resurfacing immediately at the next start of day. This change introduces a personal, single-user web and installable PWA diary/agenda accessible across PC and mobile that keeps pending handoffs visible across arbitrary gaps, supports low-friction mid-day idea capture linked to projects, and tracks future events in one private place.

## What Changes

- Build a greenfield single-page application using React Router v7 framework mode (`ssr: false`), React, TypeScript, TanStack Query, and `@supabase/supabase-js`.
- Back the app with Supabase (Postgres, single-user Email/Password Auth, and strict per-user Row Level Security) across 5 normalized tables using civil dates (`DATE` / `TIME`) to avoid timezone day-shift bugs.
- Deploy to Netlify as an online-first, installable PWA (manifest, icons, cached app shell, cached read data for offline viewing, and an offline banner/write guard).
- Implement the 3-component personal diary workflow:
  1. **Daily Diary & Gap-Proof Handoff**: Today view surfacing all open pending items from prior days (regardless of multi-day gaps), end-of-day wrap-up, dated diary logs (plain text + safe Markdown), completed-today list, past-day browsing, and a compact upcoming events strip.
  2. **Unified Projects & Activities + Mid-Day Idea Capture**: Treat projects (`project`) and life activities (`activity`) as color-coded Streams with per-stream cross-day timelines, paired with a persistent global Quick Capture modal/sheet (mobile FAB + desktop button/shortcut) and an Ideas Inbox with one-click promotion to Pending Handoff.
  3. **Future Events Calendar**: Responsive month grid and agenda view for one-off all-day and timed future events with optional stream tags.

## Capabilities

### New Capabilities

- `auth-and-data-security`: Single-user Supabase authentication (no public signup UI), persistent PWA session management, cache clearing on sign-out, missing-config error state, and strict per-user RLS across the 5 Postgres tables.
- `streams-management`: Unified Projects (`project`) and Activities (`activity`) CRUD, overview with open counts and derived last-touched pulse, filtering by kind/status, and per-stream cross-day detail timelines.
- `daily-handoff-and-diary`: Gap-proof rolling Pending Handoff pickup queue (`status = 'open'`), handoff lifecycle (create, edit, reorder, done, dismiss), end-of-day wrap-up flow, dated diary logs with safe Markdown rendering, completed-today view, date navigation, and Today's upcoming events strip.
- `midday-idea-capture`: Persistent Quick Capture trigger/sheet on every authenticated route (defaulting to Idea with mode tabs for Pending Handoff, Diary Note, and Calendar Event), General Inbox + stream-linked ideas management, and atomic one-click promotion from Idea to Pending Handoff.
- `future-events-calendar`: Responsive month grid and selected-day/upcoming agenda calendar for one-off all-day and timed events using civil dates and optional stream links.
- `responsive-pwa-and-deployment`: React Router v7 SPA (`ssr: false`) shell, TanStack Query caching and optimistic updates, mobile bottom nav / desktop sidebar layout, online-first installable PWA (`vite-plugin-pwa`, cached reads, offline indicator without offline write queue), and Netlify SPA deployment configuration.

### Modified Capabilities

_(None — greenfield project with no existing specs.)_

## Impact

- **New application codebase**: React Router v7 SPA (`app/`, `public/`), Vite/TypeScript/Tailwind configuration, and test setup in `E:\dev\agenda`.
- **New database artifacts**: Versioned SQL migration under `supabase/migrations/` defining `streams`, `handoff_items`, `ideas`, `diary_entries`, `calendar_events`, RLS policies, indexes, `updated_at` triggers, and the `promote_idea_to_handoff` SQL RPC function.
- **External services & deployment**: Requires a Supabase project (with personal user created and public sign-ups disabled) and Netlify hosting configured via `netlify.toml` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Explicit v1 exclusions (out of scope)**: No offline write/sync queue (writes require connectivity), no recurring calendar events, no web push/reminder notifications, and no multi-user sharing or public registration.
