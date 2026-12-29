# Spec Delta

## Purpose

Restricts all diary, stream, idea, handoff, and calendar data to the authenticated single owner while providing a reliable login session and clear error handling when backend configuration is missing.

## ADDED Requirements

### Requirement: Single-User Login Without Public Signup
The system SHALL expose an email and password login route (`/login`) and MUST NOT provide any public sign-up, account registration, or anonymous access workflow in the UI.

#### Scenario: Unauthenticated visitor is redirected to login
- **WHEN** an unauthenticated user navigates to `/`, `/projects`, `/projects/:streamId`, or `/calendar`
- **THEN** the application redirects the user to `/login` without fetching or displaying private records

#### Scenario: Valid credentials authenticate the owner
- **WHEN** the user submits valid email and password credentials on `/login`
- **THEN** the system establishes an authenticated session and redirects to `/`

#### Scenario: Invalid credentials show an error message
- **WHEN** the user submits an incorrect email or password on `/login`
- **THEN** the system keeps the user on `/login` and displays an inline authentication error without crashing

#### Scenario: Login screen omits public registration
- **WHEN** the user views `/login`
- **THEN** no sign-up link, registration form, or guest login button is rendered

### Requirement: Persistent Session and Clean Sign-Out
The system SHALL persist the authenticated session across browser reloads and installed PWA restarts, and sign-out SHALL clear both the auth session and all cached client data.

#### Scenario: Reload preserves authenticated session
- **WHEN** an authenticated user reloads the page or reopens the installed PWA
- **THEN** the system restores the existing session and renders the requested authenticated route

#### Scenario: Sign-out clears session and local cache
- **WHEN** an authenticated user clicks Sign Out
- **THEN** the system ends the auth session, clears all in-memory and persisted client query caches containing private records, and redirects to `/login`

### Requirement: Strict Per-User Database Isolation
The system SHALL enforce row-level security (`auth.uid() = user_id`) for SELECT, INSERT, UPDATE, and DELETE on all five data tables (`streams`, `handoff_items`, `ideas`, `diary_entries`, `calendar_events`) with `user_id` defaulting to `auth.uid()`.

#### Scenario: Authenticated owner accesses own records
- **WHEN** an authenticated user queries or mutates rows belonging to their `user_id`
- **THEN** the database permits the operation and returns or modifies only that user's rows

#### Scenario: Cross-user or unauthenticated access is denied
- **WHEN** an unauthenticated request or a request with a different `user_id` attempts to read, insert, update, or delete rows in any of the five tables
- **THEN** the database denies access and returns no unauthorized rows

### Requirement: Non-Destructive Stream Deletion
The database schema SHALL define optional `stream_id` foreign keys on `handoff_items`, `ideas`, `diary_entries`, and `calendar_events` using `ON DELETE SET NULL`.

#### Scenario: Deleting a stream preserves linked history
- **WHEN** the user deletes a stream that has linked handoff items, ideas, diary entries, or calendar events
- **THEN** the linked records remain intact with `stream_id` set to `null` and continue to appear in Today, Inbox, and Calendar views

### Requirement: Missing Backend Configuration State
The system SHALL detect missing `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` environment variables at startup and display a clear, non-crashing configuration error screen.

#### Scenario: Environment variables are absent
- **WHEN** the application boots without `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY`
- **THEN** the app renders an actionable setup error screen naming the missing variable(s) instead of throwing an uncaught runtime error
