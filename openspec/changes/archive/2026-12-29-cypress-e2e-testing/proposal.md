# Proposal

## Why

The Personal Diary & Agenda PWA currently has unit and component tests via Vitest, but no automated end-to-end verification of real-life user journeys across the live React Router SPA and Supabase backend. Critical integration behaviors—including email/password authentication, `localStorage` query cache wiping on sign-out, Postgres `CHECK` constraints, `ON DELETE SET NULL` stream deletion, the atomic `promote_idea_to_handoff` RPC, multi-day gap comeback UX, mobile layout ergonomics, and offline read-only guards—can only be caught reliably by running a real browser against a real local Supabase instance.

## What Changes

- Introduce Cypress (`^16.7.0`, compatible with Node 26+) and `start-server-and-test` (`^3.0.13`) as dev dependencies, exposing `npm run test:e2e` (auto-starts `npm run dev`, runs Cypress headlessly, shuts down cleanly) and `npm run test:e2e:open` (interactive runner).
- Add a local-only, non-destructive `cy.task()` Supabase admin harness that provisions and resets a dedicated `e2e@agenda.local` user, deletes only that user's rows across the five tables, seeds deterministic multi-day gap and diary data, and refuses to execute against any non-local host.
- Author six real-life E2E spec suites covering:
  1. Authentication, session persistence across reloads, and sign-out `localStorage` cache wipe.
  2. Streams CRUD, filtering, `/projects/:streamId` unified timeline with pre-linked creation, and non-destructive stream deletion (`ON DELETE SET NULL`).
  3. Core daily rhythm: `Ctrl+K` Quick Capture of an unassigned idea, `/ideas` triage and real `promote_idea_to_handoff` RPC promotion, Today pickup queue edit/reorder/complete/dismiss, safe Markdown diary CRUD, and End-of-Day Wrap-Up.
  4. Gap-proof comeback with seeded 4-day-old open handoffs and civil date navigation without losing the open pickup queue.
  5. Future Events Calendar: all-day and timed events, `end_time < start_time` validation, month navigation, Today's 7-day Upcoming strip, edit, and delete.
  6. Mobile viewport (`390x844`) navigation/FAB ergonomics and offline read-only mode (offline banner, disabled writes, readable cached data, and recovery on reconnect).
- Isolate Cypress TypeScript configuration (`cypress/tsconfig.json` and root `tsconfig.json` exclusions) so Mocha/Chai globals never collide with Vitest globals.
- Add minimal, targeted `data-testid` attributes only where responsive desktop/mobile DOM duplicates or repeated rows require unambiguous selection.
- Document local E2E prerequisites and usage in `README.md`.

## Capabilities

### New Capabilities

- `e2e-testing`: Automated Cypress end-to-end test harness running against local Supabase and the dev server, with safe test-user data isolation, session reuse, and deterministic coverage of desktop, mobile, and offline read-only real-life user scenarios.

### Modified Capabilities

_(None — no archived specs exist under `openspec/specs/` yet, and no existing product requirements in `personal-diary-pwa` are changing.)_

## Impact

- **New dev dependencies**: `cypress` and `start-server-and-test` in `package.json`.
- **New test files and config**: `cypress.config.ts`, `cypress/tsconfig.json`, `cypress/support/`, and six specs under `cypress/e2e/`.
- **Minor existing file updates**: `package.json` (scripts), `tsconfig.json` (exclude Cypress files), minimal `data-testid` additions in select `app/` routes/components (no behavior changes), and `README.md` (E2E instructions).
- **Local runtime dependency**: Requires the existing Docker-backed local Supabase stack (`http://127.0.0.1:54321`) with `0001_initial_schema.sql` applied; leaves other local dev users and data untouched.
- **Explicit exclusions (out of scope)**: No GitHub Actions / CI pipeline file (workspace is not a Git repository yet), no Service Worker / `npm run preview` production-bundle E2E tests, no cross-user RLS E2E spec, and no `cy.intercept()` stubbing of Supabase APIs.
