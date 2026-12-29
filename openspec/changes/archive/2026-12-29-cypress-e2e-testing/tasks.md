# Tasks

## 1. Tooling, Config, and TypeScript Isolation

- [x] 1.1 Install `cypress@^16.7.0` and `start-server-and-test@^3.0.13` as dev dependencies, add `test:e2e` and `test:e2e:open` scripts to `package.json` (plus optional `typecheck:e2e`), and verify `npx cypress --version` executes cleanly on Node `v26.13.0`.
- [x] 1.2 Confirm whether `npm run dev` binds cleanly to `localhost` or `127.0.0.1` on Windows, configure `cypress.config.ts` with matching `baseUrl`, `viewportWidth`/`viewportHeight`, `specPattern`, and `supportFile`, and verify `start-server-and-test` reaches the dev server without hanging.
- [x] 1.3 Exclude `"cypress"` and `"cypress.config.ts"` from root `tsconfig.json`, create `cypress/tsconfig.json` with `"types": ["cypress", "node"]`, and verify both `npm run typecheck` and `npx tsc -p cypress/tsconfig.json --noEmit` pass with zero global type conflicts.

## 2. Local Supabase Admin Harness and Custom Commands

- [x] 2.1 Implement the Node-side Supabase admin helper (`cypress/support/supabase-admin.ts`) and register `cy.task()` handlers in `cypress.config.ts`: resolve URL and `SERVICE_ROLE_KEY` from env vars with cached `npx supabase status -o json` fallback, enforce the strict `127.0.0.1`/`localhost` hostname guard, provision/reset `e2e@agenda.local` via `auth.admin`, delete only that user's rows in FK-safe order (`calendar_events`, `diary_entries`, `ideas`, `handoff_items`, `streams`), and provide deterministic seeding helpers accepting explicit civil `YYYY-MM-DD` dates; verify the hostname guard rejects a non-local URL and errors clearly when Supabase is unreachable.
- [x] 2.2 Implement `cypress/support/e2e.ts` and `cypress/support/commands.ts` providing `cy.loginAsTestUser()` (cached via `cy.session()`), `cy.resetTestData()` (calls `resetTestUserData` task and clears only `localStorage` key `personal-diary-pwa-query-cache-v1`), and typed `Cypress.Chainable` declarations; verify `npx tsc -p cypress/tsconfig.json --noEmit` passes.

## 3. Targeted Test Selectors

- [x] 3.1 Add minimal, targeted `data-testid` attributes to disambiguate responsive DOM duplicates in `app/routes/protected-layout.tsx` (desktop sidebar vs mobile header `Sign Out`, desktop button vs mobile FAB `Quick Capture`) and `app/routes/today.tsx` (`lg:hidden` vs `hidden lg:block` `dateControls` wrapper), plus any repeated list item hooks needed by specs, without altering visual layout or behavior; verify `npm run typecheck` and `npm run test` stay green.

## 4. Core Desktop E2E Specs (`01`–`05`)

- [x] 4.1 Create `cypress/e2e/01-auth-and-session.cy.ts` covering unauthenticated redirects (`/`, `/projects`, `/calendar`), absence of public sign-up/guest controls on `/login`, invalid-credential inline error, valid sign-in to `/`, reload session persistence, and Sign Out wiping `personal-diary-pwa-query-cache-v1` (waiting for `throttleTime: 1000` persistence before clicking Sign Out); verify the spec passes against local Supabase.
- [x] 4.2 Create `cypress/e2e/02-streams-and-timeline.cy.ts` covering blank-name validation, creating `project` and `activity` streams, filtering by kind and status, archiving and restoring, `/projects/:streamId` unified timeline with pre-linked creation (handoff, idea, diary note, calendar event), and deleting a stream with confirmation while confirming linked records survive unassigned (`ON DELETE SET NULL`); verify the spec passes.
- [x] 4.3 Create `cypress/e2e/03-daily-rhythm.cy.ts` covering `Ctrl+K` Quick Capture of an unassigned idea (verifying sidebar badge increment), `/ideas` stream assignment and real `promote_idea_to_handoff` RPC promotion to Today's Pending Pickup queue, editing/reordering (`Move up`/`Move down`)/completing/dismissing handoff items, Markdown diary CRUD with raw `<script>` neutralization, and End-of-Day Wrap-Up saving a closing note plus queued pending items; verify the spec passes.
- [x] 4.4 Create `cypress/e2e/04-gap-comeback-and-dates.cy.ts` using `cy.task()` seeding for open handoffs with `origin_date` 4 civil days in the past plus a historical diary entry, verifying relative `4 days ago` origin labels on Today and confirming `Previous Day`, `Next Day`, `Select diary date`, and `Back to Today` switch diary/completed views while keeping Pending Pickup visible; verify the spec passes.
- [x] 4.5 Create `cypress/e2e/05-calendar-and-upcoming.cy.ts` covering `end_time < start_time` validation error, creating all-day and timed events within the next 7 civil days, verifying them in Today's `Upcoming (7 days)` strip, navigating Next/Previous Month and `Today`, and editing then deleting an event with confirmation; verify the spec passes.

## 5. Mobile Viewport and Offline Read-Only Spec (`06`)

- [x] 5.1 Create `cypress/e2e/06-mobile-and-offline.cy.ts` verifying `390x844` layout has no horizontal overflow, bottom navigation (`Today`, `Projects`, `Calendar`), header `Ideas Inbox` link and badge, floating `Quick Capture` FAB capture flow, and Chromium CDP `Network.emulateNetworkConditions` offline read-only mode (waiting for `personal-diary-pwa-query-cache-v1` persistence before disconnecting, verifying offline banner, disabled writes, readable cached data, reconnect recovery, and guaranteed `afterEach` restore to `offline: false` + `online` event); verify the spec passes headlessly in Electron/Chromium.

## 6. Documentation and Full Verification

- [x] 6.1 Update `README.md` with local Supabase prerequisites, `npm run test:e2e`, `npm run test:e2e:open`, optional env var overrides (`E2E_SUPABASE_URL`, `E2E_SUPABASE_SERVICE_ROLE_KEY`), the local-only safety guard, and Chromium/Electron offline-emulation note; verify commands match `package.json` scripts exactly.
- [x] 6.2 Run `npm run typecheck`, `npx tsc -p cypress/tsconfig.json --noEmit`, `npm run test`, and two consecutive runs of `npm run test:e2e` against local Supabase to verify zero errors, repeat-run determinism, clean dev server shutdown, and preservation of any non-test local user data.

## Workflow follow-up

- Review implementation and test results, then archive `cypress-e2e-testing` via `/openspec-archive-change` once verified.
