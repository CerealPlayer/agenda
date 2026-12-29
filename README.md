# Personal Diary & Agenda PWA

A personal, single-user web app and installable PWA for keeping track of ongoing projects, life activities, gap-proof daily handoffs, mid-day ideas, and future events across PC and mobile.

Built with **React Router v7 (`ssr: false`)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **TanStack Query v5**, **Supabase** (Postgres + Auth + RLS), and **Netlify** static hosting.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```bash
   cp .env.example .env
   ```
   - `VITE_SUPABASE_URL`: Your Supabase project URL (`https://<project-ref>.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY`: Your Supabase public `anon` key
3. Start the dev server:
   ```bash
   npm run dev
   ```

If either environment variable is missing, the app renders an actionable configuration error screen rather than crashing.

## Scripts

- `npm run dev` — Start the React Router dev server
- `npm run build` — Build the static SPA (`build/client/`) and generate the Workbox service worker (`build/client/sw.js`)
- `npm run typecheck` — Generate route types and run TypeScript (`tsc --noEmit`)
- `npm run test` — Run unit and component tests with Vitest
- `npm run test:e2e` — Start the dev server on `http://127.0.0.1:5173`, run all Cypress E2E specs headlessly, and shut down cleanly
- `npm run test:e2e:open` — Start the dev server and open the interactive Cypress UI
- `npm run typecheck:e2e` — Type-check Cypress config, support helpers, and specs (`cypress/tsconfig.json`)
- `npm run preview` — Serve `build/client/` locally with SPA fallback for smoke testing

## End-to-End Testing (Cypress)

The Cypress suite tests real-life user journeys against the live SPA dev server and a **local** Supabase stack:

1. Start local Supabase (requires Docker Desktop):
   ```bash
   npx supabase start
   ```
   Ensure `.env.local` points `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at the local instance (`http://127.0.0.1:54321`).
2. Run the headless suite (automatically starts and tears down `npm run dev:e2e`):
   ```bash
   npm run test:e2e
   ```
   Or launch the interactive runner:
   ```bash
   npm run test:e2e:open
   ```

### Test Harness Details & Safety Guard

- **Dedicated test user:** `cypress/support/supabase-admin.ts` provisions and resets only `e2e@agenda.local` and deletes only that user's rows across the five tables in FK-safe order (`calendar_events`, `diary_entries`, `ideas`, `handoff_items`, `streams`). Other local accounts and records are never modified.
- **Credential resolution:** Reads `E2E_SUPABASE_URL` (or `VITE_SUPABASE_URL`) and `E2E_SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) from environment variables, falling back to cached `npx supabase status -o json` output if unset.
- **Local-only guard:** Destructive reset and seed tasks refuse to run unless the resolved Supabase hostname is `127.0.0.1` or `localhost`.
- **Offline emulation note:** `cypress/e2e/06-mobile-and-offline.cy.ts` uses Chromium DevTools Protocol (`Network.emulateNetworkConditions`), so run the offline spec in Electron (Cypress default) or a Chromium-based browser.

## Supabase Setup

1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** and run the full migration file:
   [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql)
   This creates:
   - Five tables with strict Row Level Security (`auth.uid() = user_id`): `streams`, `handoff_items`, `ideas`, `diary_entries`, `calendar_events`
   - Civil `DATE` / `TIME` columns to prevent timezone day-shift bugs
   - `ON DELETE SET NULL` foreign keys so deleting a stream preserves linked records
   - Composite indexes and `updated_at` triggers
   - The `SECURITY INVOKER` RPC `promote_idea_to_handoff(p_idea_id uuid, p_origin_date date)` for atomic idea-to-handoff promotion
3. Create your single personal user in **Authentication → Users → Add user** (email + password).
4. **Important (single-user security):** In **Authentication → Providers / Sign In settings**, disable **Allow new users to sign up**. The UI intentionally has no public sign-up page, and disabling sign-ups at the backend ensures nobody can register via the public anon API.

### Free-Tier Inactivity Caveat

Supabase free-tier projects automatically pause after **7 days of inactivity**. Normal daily diary use keeps the project active; if it ever pauses, you can resume it from the Supabase Dashboard with data intact.

## Netlify Deployment

1. Push this repository to GitHub/GitLab/Bitbucket and import it into **Netlify**.
2. Netlify will automatically read [`netlify.toml`](./netlify.toml):
   - Build command: `npm run build`
   - Publish directory: `build/client`
   - SPA fallback redirect: `/* -> /index.html` (`200`)
   - Cache headers: `must-revalidate` for `/index.html`, `/sw.js`, and `/manifest.webmanifest`; `immutable` for `/assets/*`
3. In **Site configuration → Environment variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Trigger a deploy. Once deployed over HTTPS, install the app on desktop Chrome/Edge or mobile Android/iOS ("Add to Home Screen").

## Offline Mode (v1 Scope)

The app is **online-first**:
- The service worker caches the app shell (`build/client/sw.js`).
- TanStack Query persists read data to `localStorage` so previously fetched items remain readable offline (and are wiped immediately on sign-out).
- Mutations (create, edit, promote, complete, delete) require an internet connection; while offline, a persistent banner is shown and write controls are disabled.
- Out of scope for v1: offline write/sync queues, recurring calendar events, web push notifications, and multi-user sharing.
