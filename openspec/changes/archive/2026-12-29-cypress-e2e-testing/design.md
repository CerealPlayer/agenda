# Design

## Context

See [proposal.md](./proposal.md) for motivation and scope, and [specs/e2e-testing/spec.md](./specs/e2e-testing/spec.md) for behavioral requirements.

Current workspace constraints verified directly against `E:\dev\agenda`:
- Node `v26.13.0` and npm `11.20.0` on Windows PowerShell 5.1; workspace is not yet a Git repository.
- React Router v7 SPA (`ssr: false` in `react-router.config.ts`) served locally via `npm run dev` (`react-router dev`).
- Local Supabase stack is already running in Docker at `http://127.0.0.1:54321` (Supabase CLI `3.8.0`) with `supabase/migrations/0001_initial_schema.sql` applied and `.env.local` configured with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- `supabase/config.jsonc` caps `auth.rate_limit.sign_in_sign_ups` at `30` requests per 5 minutes per IP.
- `app/lib/query-client.ts` persists TanStack Query reads to `localStorage` under `personal-diary-pwa-query-cache-v1` with `throttleTime: 1000`.
- `tsconfig.json` includes `**/*` with `types: ["vite/client", "vitest/globals"]`; `vitest.config.ts` already restricts unit tests to `app/**/*.test.{ts,tsx}`.

## Goals / Non-Goals

**Goals:**
- Exercise real browser-to-Supabase integration boundaries (Auth, RLS, `CHECK` constraints, `ON DELETE SET NULL`, `promote_idea_to_handoff` RPC) deterministically against local Supabase.
- Guarantee repeatability across consecutive runs without touching other local dev accounts or data.
- Keep selectors resilient across desktop and mobile viewports with minimal changes to application components.
- Ensure Cypress runs cleanly on Node 26 / Windows and coexists cleanly with `npm run typecheck` and `npm run test`.

**Non-Goals:**
- Production-bundle / Service Worker testing (`npm run preview` + `/sw.js`).
- CI workflow authoring (no Git repo yet).
- Network-mocked Supabase E2E runs (`cy.intercept()` stubs).
- Cross-user RLS E2E spec (covered by Postgres policies; deferred as a separate enhancement if desired later).

## Decisions

### 1. Runner & Dev Server Orchestration: Cypress 16 + `start-server-and-test`
- **Choice**: Install `cypress@^16.7.0` and `start-server-and-test@^3.0.13` as dev dependencies.
  - `npm run test:e2e` starts `npm run dev`, waits for the dev server URL to respond HTTP 200, executes `cypress run`, and terminates the server cleanly.
  - `npm run test:e2e:open` starts `npm run dev` (or attaches to an already-running dev server) and opens the interactive Cypress UI.
- **Host/port handling on Windows**: React Router's Vite dev server defaults to `http://localhost:5173`. Configure `baseUrl: "http://localhost:5173"` in `cypress.config.ts` and wait on `http-get://localhost:5173` (or explicitly verify whether `localhost` vs `127.0.0.1` binds cleanly on Windows IPv4/IPv6 before locking the script URL) so `start-server-and-test` never hangs waiting on an IPv6 mismatch.
- **Why over alternatives**: `cypress@^16.7.0` explicitly declares `"node": "^22.0.0 || ^24.0.0 || >=26.0.0"`, avoiding Node 26 engine/runtime incompatibilities. `start-server-and-test` is lightweight, cross-platform on Windows/POSIX, and avoids fragile hand-rolled background-process shell scripts.

### 2. Non-Destructive Local Supabase Admin `cy.task()` Harness
- **Choice**: Implement Node-side tasks registered in `cypress.config.ts` (under `cypress/support/supabase-admin.ts` or inline helper module):
  - **Config resolution**: Read URL from `process.env.E2E_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL` and service role key from `process.env.E2E_SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY`. If either is missing, run `npx supabase status -o json` once and cache the resolved `{ apiUrl, serviceRoleKey }` in memory. If that command fails or reports Supabase is stopped, throw an actionable error telling the developer to start local Supabase.
  - **Local-only hostname guard**: Parse the resolved URL and throw immediately unless `hostname === "127.0.0.1" || hostname === "localhost"`. This prevents accidental wipes if cloud env vars are ever loaded.
  - **Dedicated test user**: Provision (or retrieve and confirm password for) `e2e@agenda.local` with a deterministic local password via `auth.admin` (`email_confirm: true`), ensuring zero reliance on manual Dashboard setup or Mailpit email confirmation.
  - **FK-safe per-test cleanup**: Delete only rows where `user_id = testUserId` in dependency-safe order: `calendar_events` -> `diary_entries` -> `ideas` -> `handoff_items` -> `streams` (clearing `ideas` before `handoff_items` cleanly handles `ideas.promoted_handoff_id`).
  - **Deterministic seeding**: Provide task helpers (e.g., `seedGapScenario`, `seedStreams`, `seedRecords`) that accept explicit civil `YYYY-MM-DD` dates computed cleanly so tests can reproduce 4-day-old handoffs and historical diary logs without brittle UI date manipulation or clock mocking.
- **Why over alternatives**: Calling `supabase db reset` wipes all local users and slows every test to several seconds. Deleting only `e2e@agenda.local` rows via the admin client is fast (~tens of ms per test), preserves personal dev data, and tests real Postgres constraints and RPCs.

### 3. Auth Rate-Limit Strategy & Persisted Query Cache Hygiene
- **Choice**:
  - `01-auth-and-session.cy.ts` exercises the full `/login` UI flow (unauth redirects, no signup UI, invalid credentials, valid login, reload persistence, and Sign Out cache wipe).
  - Feature specs `02`–`06` call `cy.loginAsTestUser()`, implemented with `cy.session()` so Cypress caches and restores Supabase's `localStorage` auth session across tests instead of posting `/auth/v1/token` repeatedly—keeping sign-in calls well below the `30` / 5 min limit in `supabase/config.jsonc`.
  - Provide `cy.resetTestData()` which calls the `resetTestUserData` task AND removes only `personal-diary-pwa-query-cache-v1` from `localStorage` (preserving the Supabase auth key) so stale cached reads never bleed between tests.
  - **Throttle wait requirement**: Because `createSyncStoragePersister` in `app/lib/query-client.ts` writes with `throttleTime: 1000`, any test asserting that Sign Out wipes `personal-diary-pwa-query-cache-v1` or asserting that Offline mode serves persisted reads MUST first wait (`cy.window().should((win) => expect(win.localStorage.getItem("personal-diary-pwa-query-cache-v1")).to.be.a("string"))`) before signing out or going offline.
- **Why over alternatives**: Using `cy.clearAllLocalStorage()` in global `beforeEach` would wipe the Supabase session restored by `cy.session()` and force fresh logins on every test. Scoped cache-key removal keeps tests fast and isolated.

### 4. Selector Strategy & Verified Responsive DOM Duplicates
- **Choice**: Prefer existing semantic labels, ARIA roles, and `aria-label`s across the app. Add minimal `data-testid` attributes only where responsive layout duplicates or repeated list rows would cause ambiguous matches.
- **Verified duplicate elements in the current codebase**:
  - `app/routes/protected-layout.tsx`:
    - `Quick Capture` button appears twice (desktop sidebar button and mobile floating FAB).
    - `Sign Out` button appears twice (desktop sidebar and mobile sticky top header).
  - `app/routes/today.tsx`:
    - `dateControls` renders twice (`lg:hidden` container for mobile/tablet and `hidden lg:block` container for desktop sidebar), duplicating `Previous Day`, `Next Day`, `Select diary date`, and `Back to Today`.
- Using targeted `data-testid` hooks (or scoping to visible containers via `:visible` + targeted `data-testid` on ambiguous wrappers/items) prevents flaky strict-mode failures across viewports without restructuring layout components.

### 5. Offline Read-Only Emulation via Chromium CDP + Guaranteed Restore
- **Choice**: In `cypress/e2e/06-mobile-and-offline.cy.ts`, toggle offline mode using `Cypress.automation("remote:debugger:protocol", { command: "Network.emulateNetworkConditions", params: { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 } })` paired with dispatching `window.dispatchEvent(new Event("offline"))` (and matching `offline: false` + `online` event to reconnect).
  - Always restore `offline: false` in an `afterEach` hook so a failing assertion never leaves subsequent specs disconnected.
  - Because CDP `Network.emulateNetworkConditions` is Chromium-specific, document running offline tests on Chromium/Electron (Cypress default).
- **Why over alternatives**: Only dispatching `window` `offline` events fails to block real fetch requests; only cutting CDP network without firing the browser event can inconsistently update `navigator.onLine` in headless Electron. Combining both reliably matches `app/lib/online-status.tsx` behavior and real network failure.

### 6. TypeScript & Vitest Isolation
- **Choice**:
  - Add `"cypress"` and `"cypress.config.ts"` to `exclude` in root `tsconfig.json` (keeping `"vitest.config.ts"` excluded as it already is) so Mocha/Chai globals (`describe`, `it`, `expect`, `cy`) never collide with `vitest/globals`.
  - Add `cypress/tsconfig.json` extending minimal ES2022/DOM settings with `"types": ["cypress", "node"]` and `"include": ["**/*.ts", "../cypress.config.ts"]`.
  - Add a `typecheck:e2e` script (optional convenience) or verify via `npx tsc -p cypress/tsconfig.json --noEmit` during verification; leave `vitest.config.ts` untouched since `include: ["app/**/*.test.{ts,tsx}"]` already ignores `cypress/`.

## Risks / Trade-offs

- **Windows `localhost` vs `127.0.0.1` mismatch in `start-server-and-test`** → Explicitly test dev server reachability during implementation and match the bound host in `package.json` and `cypress.config.ts`.
- **Node `v26.13.0` + Cypress Electron binary download/launch quirks on Windows** → Verify Cypress installs and launches headlessly on the first tooling task before writing all six specs; fall back to `--browser chrome`/`edge` only if Electron hits a local OS issue.
- **`throttleTime: 1000` race in cache-wipe & offline tests** → Explicitly wait for `personal-diary-pwa-query-cache-v1` to be non-null in `localStorage` before asserting sign-out wipe or disconnecting the network.
- **Unreachable local Supabase** → `cy.task()` caches config resolution and fails fast with a clear message telling the user to run `npx supabase start`.
- **CDP offline emulation leaves browser offline after a mid-test failure** → Guard with an `afterEach` hook restoring `offline: false` and dispatching `online`.
- **No CI automation yet** → Acceptable for v1 because `E:\dev\agenda` is not initialized as a Git repository; README will document running `npm run test:e2e` locally.

## Migration Plan

1. Install dev dependencies (`cypress`, `start-server-and-test`), add `cypress.config.ts`, `cypress/tsconfig.json`, and update root `tsconfig.json` exclusions and `package.json` scripts.
2. Implement local Supabase admin tasks and custom Cypress commands (`cy.loginAsTestUser()`, `cy.resetTestData()`).
3. Add minimal `data-testid` attributes to responsive duplicate elements (`protected-layout.tsx`, `today.tsx`) and any repeated list wrappers as needed by specs.
4. Author specs `01` through `06` and verify green repeat runs alongside `npm run typecheck` and `npm run test`.
5. **Rollback**: Remove `cypress.config.ts`, `cypress/`, dev dependencies, and optional `data-testid` attributes; no database schema migrations or production runtime changes are involved.

## Open Questions

_(None — all design decisions are settled.)_
