# e2e-testing Specification

## Purpose

Defines the observable behavior and coverage contract for the automated Cypress end-to-end test suite verifying real-life user journeys across the live Personal Diary & Agenda SPA and a local Supabase backend without affecting non-test data.

## Requirements

### Requirement: Local-Only Cypress E2E Harness and Safe Data Isolation
The test harness SHALL execute the live SPA dev server against a local Supabase backend, provide repeatable headless and interactive commands, isolate all test mutations to a dedicated test user, and refuse to run destructive reset or seed tasks against any non-local host.

#### Scenario: Running the headless E2E suite starts and tears down the app server
- **WHEN** a developer runs `npm run test:e2e` with local Supabase running
- **THEN** the command starts the dev server, waits until it responds, runs all Cypress E2E specs headlessly, exits with the test suite's status code, and shuts down the dev server cleanly

#### Scenario: Destructive reset and seed tasks reject non-local hosts
- **WHEN** a reset or seed task is invoked with a Supabase URL whose hostname is not `127.0.0.1` or `localhost`
- **THEN** the task aborts immediately with an explicit error without modifying any auth users or database rows

#### Scenario: Test setup preserves non-test local user data
- **WHEN** the harness provisions or resets data for the dedicated test user (`e2e@agenda.local`)
- **THEN** only records owned by that test user are deleted across all five tables, leaving other local accounts and their records intact

#### Scenario: Missing local Supabase produces an actionable error
- **WHEN** the E2E suite runs while local Supabase is unreachable and no override credentials are supplied
- **THEN** the harness fails with a clear error indicating that local Supabase must be started

### Requirement: Auth Lifecycle, Session Caching, and Cache-Wipe E2E Coverage
The E2E suite SHALL verify unauthenticated redirects, invalid-credential error handling, absence of public sign-up controls, session persistence across reloads, and complete clearing of persisted client query data on sign-out, while reusing cached sessions across feature specs to stay within auth rate limits.

#### Scenario: Unauthenticated access and invalid credentials are handled properly
- **WHEN** the auth spec visits `/`, `/projects`, and `/calendar` without a session, inspects `/login`, and submits invalid credentials
- **THEN** protected routes redirect to `/login`, no sign-up or guest login UI is rendered, and invalid credentials display an inline error without leaving `/login`

#### Scenario: Valid sign-in persists across reload and sign-out wipes persisted cache
- **WHEN** the auth spec signs in with valid test-user credentials, reloads `/`, waits for the persisted query cache entry to be populated in `localStorage`, and clicks Sign Out
- **THEN** the session survives the reload, Sign Out redirects to `/login`, and the persisted query cache entry (`personal-diary-pwa-query-cache-v1`) is removed

#### Scenario: Feature specs reuse authenticated sessions safely
- **WHEN** feature specs run across multiple tests in a single suite execution
- **THEN** they reuse the authenticated session via session caching and clear stale persisted query cache between tests so auth rate limits are not exceeded and prior test data does not leak

### Requirement: Streams Lifecycle, Unified Timeline, and Non-Destructive Deletion E2E Coverage
The E2E suite SHALL verify creating, validating, filtering, archiving, restoring, inspecting, and deleting project and activity streams against real Postgres persistence, confirming that deleting a stream preserves linked records as unassigned.

#### Scenario: Streams CRUD, validation, and filtering work end to end
- **WHEN** the streams spec attempts to submit a blank stream name, creates a `project` and an `activity` stream, filters by kind and status, and archives then restores a stream
- **THEN** blank names show a validation error, filters show only matching streams, and status transitions persist across page fetches

#### Scenario: Unified stream timeline supports pre-linked creation and non-destructive deletion
- **WHEN** the streams spec opens `/projects/:streamId`, creates a linked handoff, idea, diary note, and calendar event, then deletes the stream with confirmation
- **THEN** the app redirects to `/projects` and the previously linked records remain visible as unassigned items on Today, Ideas, and Calendar

### Requirement: Daily Rhythm, Quick Capture, Idea Promotion RPC, and End-of-Day Wrap-Up E2E Coverage
The E2E suite SHALL verify the core daily workflow from keyboard-triggered Quick Capture through atomic idea promotion via the real `promote_idea_to_handoff` RPC, Pending Pickup queue management, XSS-safe Markdown diary logging, and End-of-Day Wrap-Up.

#### Scenario: Quick Capture idea is triaged and promoted via real RPC
- **WHEN** the daily rhythm spec opens Quick Capture with `Ctrl+K`, saves an unassigned idea, navigates to `/ideas`, assigns a stream, and clicks `Promote to Pending`
- **THEN** the unassigned inbox badge increments on capture, and after promotion the idea disappears from the inbox and appears in Today's Pending Pickup queue linked to that stream

#### Scenario: Pending Pickup supports editing, reordering, completion, and dismissal
- **WHEN** the daily rhythm spec edits a pending item, reorders items with `Move up` and `Move down`, marks one item done, and dismisses another
- **THEN** the updated text and order persist, the completed item moves to `Completed Today`, and the dismissed item leaves the open queue

#### Scenario: Diary Markdown entries neutralize raw script tags and Wrap-Up queues next-session items
- **WHEN** the daily rhythm spec creates, edits, and deletes a diary entry containing Markdown plus a raw `<script>` tag, then submits an End-of-Day Wrap-Up with a closing note and queued pending items
- **THEN** Markdown formats cleanly while the raw `<script>` element is not rendered as executable markup, and the closing reflection and queued pending items appear on Today

### Requirement: Gap-Proof Multi-Day Comeback and Civil Date Navigation E2E Coverage
The E2E suite SHALL verify that open handoffs originating multiple civil days in the past resurface on Today with accurate relative origin labels and remain visible while browsing past or future diary dates.

#### Scenario: Multi-day carried-over handoffs surface with relative origin age
- **WHEN** the gap-comeback spec seeds open handoffs with `origin_date` set 4 civil days prior (alongside a historical diary entry) and opens `/`
- **THEN** Today displays the carried-over handoffs with a `4 days ago` relative origin label

#### Scenario: Navigating diary dates preserves the open Pending Pickup queue
- **WHEN** the gap-comeback spec navigates using `Previous Day`, `Next Day`, the diary date picker, and `Back to Today`
- **THEN** Diary Log and Completed on Date update for the selected civil date while Pending Pickup continues displaying open handoffs

### Requirement: Future Events Calendar and Upcoming Strip E2E Coverage
The E2E suite SHALL verify creating all-day and timed future events, client-side time validation, month navigation, reflection in Today's 7-day Upcoming strip, editing, and deletion.

#### Scenario: Calendar validates time ranges and persists all-day and timed events
- **WHEN** the calendar spec attempts to save a timed event with `end_time` earlier than `start_time`, then saves a valid all-day event and a valid timed event within the next 7 civil days
- **THEN** the invalid time range is blocked with an inline validation error, valid events appear on their exact civil date in the month grid and selected-day list, and both appear in Today's `Upcoming (7 days)` strip

#### Scenario: Month navigation, event editing, and deletion work reliably
- **WHEN** the calendar spec steps to the next and previous months, jumps back via `Today`, edits an existing event, and deletes it with confirmation
- **THEN** month headings and grid dates update accurately, edits persist, and the deleted event is removed from both Calendar and Today's upcoming strip

### Requirement: Responsive Mobile Viewport and Offline Read-Only Mode E2E Coverage
The E2E suite SHALL verify mobile ergonomics at `390x844` and confirm that offline read-only behavior keeps cached reads accessible while blocking writes until connectivity resumes.

#### Scenario: Mobile viewport renders bottom navigation, header Ideas link, and FAB without horizontal overflow
- **WHEN** the mobile spec loads the authenticated app at `390x844`, navigates via the bottom bar (`Today`, `Projects`, `Calendar`), checks the header `Ideas Inbox` link and badge, and captures an item via the floating `Quick Capture` button
- **THEN** there is no horizontal overflow, mobile navigation controls remain reachable, and the captured item is saved successfully

#### Scenario: Offline mode displays banner, preserves cached reads, disables writes, and recovers online
- **WHEN** the offline spec waits for persisted query data in `localStorage`, transitions Chromium offline, inspects the UI, and then restores connectivity
- **THEN** while offline the persistent offline banner is visible, write controls are disabled, and previously loaded data remains readable; after reconnecting, the banner clears and write controls become enabled again

### Requirement: TypeScript and Unit Test Runner Compatibility
Adding Cypress E2E configuration and specs SHALL NOT break `npm run typecheck` or cause Vitest to execute or collide with Cypress tests.

#### Scenario: Type checking and Vitest pass cleanly alongside Cypress
- **WHEN** a developer runs `npm run typecheck` and `npm run test` after Cypress is installed and configured
- **THEN** root TypeScript excludes Cypress files with zero global type conflicts, Cypress compiles under its own `cypress/tsconfig.json`, and Vitest runs only `app/**/*.test.{ts,tsx}` unit/component tests
