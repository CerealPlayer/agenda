# Spec Delta

## Purpose

Defines the responsive PC/mobile SPA shell, cached data responsiveness with optimistic updates, online-first installable PWA experience with offline read mode, and static Netlify deployment configuration.

## ADDED Requirements

### Requirement: Client-Side SPA Routing and Direct Backend Caching
The application SHALL operate as a client-side single-page application communicating directly with the configured Supabase backend through cached client queries and scoped cache invalidation after mutations.

#### Scenario: Deep-link route loads directly on refresh
- **WHEN** the user opens or refreshes a deep route such as `/projects`, `/projects/:streamId`, `/calendar`, or `/login` directly on the deployed host
- **THEN** the host serves the SPA entry HTML with HTTP 200 and client routing renders the requested screen

#### Scenario: Mutations update related views promptly
- **WHEN** a user creates, edits, promotes, completes, or deletes any record
- **THEN** all affected query views (Today, Ideas, Streams, Stream Detail, Calendar) reflect the updated data without requiring a manual page reload

### Requirement: Optimistic Updates with Rollback on Failure
Common interactive toggles (such as completing or dismissing a handoff item) SHALL update the UI immediately and roll back cleanly with an inline error notification if the backend request fails.

#### Scenario: Check off handoff item rolls back on server failure
- **WHEN** the user marks a handoff item done and the backend update returns an error
- **THEN** the item is restored to the open Pickup queue and an error message is shown so no state appears falsely saved

### Requirement: Responsive Desktop and Mobile Layout
The authenticated shell SHALL render a bottom navigation bar (`Today`, `Projects`, `Calendar`) with safe-area padding and at least 44px touch targets on narrow viewports (`< 768px`), and a persistent sidebar/header navigation layout on wider viewports (`>= 768px`).

#### Scenario: Mobile viewport renders bottom navigation
- **WHEN** the app is viewed on a viewport narrower than 768px (including installed mobile PWAs with notched displays)
- **THEN** primary navigation appears in a fixed bottom bar honoring safe-area bottom insets, and interactive controls remain at least 44px tall without horizontal overflow

#### Scenario: Desktop viewport renders spacious navigation
- **WHEN** the app is viewed on a viewport 768px or wider
- **THEN** primary navigation appears in a sidebar/header layout alongside the main content and the mobile bottom bar is hidden

### Requirement: Online-First Installable PWA Behavior
The deployed application SHALL ship a valid web app manifest (`display: standalone`, 192px, 512px, and maskable icons, plus Apple touch icon/meta tags) and a service worker that caches the app shell, while persisting recent read data locally for offline viewing.

#### Scenario: App meets installability requirements
- **WHEN** the production build is served over HTTPS (e.g., Netlify)
- **THEN** the response serves a valid manifest, icon assets, and registered service worker enabling installation on desktop Chrome/Edge and mobile Android/iOS home screens

#### Scenario: Cached app shell and read data load while offline
- **WHEN** a previously signed-in user opens the installed PWA without network connectivity
- **THEN** the cached app shell renders previously fetched data for read-only browsing without displaying a browser offline crash page

### Requirement: Offline Indicator and Write Guard Without Write Queue
The application SHALL NOT queue offline mutations in v1; instead, when connectivity is lost, it SHALL display a persistent offline banner and guard write actions with clear user feedback.

#### Scenario: Attempt to save while offline
- **WHEN** `navigator.onLine` is `false` and the user views the app or triggers a create, edit, promote, complete, or delete action
- **THEN** a visible offline banner is displayed and write actions are disabled or blocked with a message explaining that saving requires an internet connection

#### Scenario: Reconnecting restores write capability
- **WHEN** browser connectivity returns (`online` event fires)
- **THEN** the offline banner disappears, write controls re-enable, and cached queries refetch fresh state from Supabase

### Requirement: Netlify SPA Deployment and Cache Headers
The repository SHALL include a Netlify configuration publishing the client build directory (`build/client`) with a `/* -> /index.html` 200 SPA fallback and cache headers that keep `index.html`, `sw.js`, and `manifest.webmanifest` fresh while caching fingerprinted assets immutably.

#### Scenario: Netlify serves SPA fallback and proper cache policy
- **WHEN** the app is deployed with `netlify.toml`
- **THEN** unknown SPA paths return `/index.html` with status 200, service worker/manifest/HTML files are served with revalidation headers, and `/assets/*` files are served with long-lived immutable caching
