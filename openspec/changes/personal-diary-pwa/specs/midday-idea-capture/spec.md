# Spec Delta

## Purpose

Enables low-friction mid-day capture of ideas, pending handoffs, diary notes, and future events from anywhere in the app, with a filterable Ideas Inbox and atomic promotion into active pending handoffs.

## ADDED Requirements

### Requirement: Persistent Global Quick Capture Trigger
Every authenticated route SHALL expose a persistent Quick Capture trigger (floating action button on mobile, header/sidebar button plus `Cmd/Ctrl+K` or `Alt+N` keyboard shortcut on desktop) that opens a focused capture modal or sheet.

#### Scenario: Open Quick Capture on mobile
- **WHEN** the user taps the persistent floating action button on a mobile viewport from any authenticated route
- **THEN** the Quick Capture sheet opens without losing the underlying route

#### Scenario: Open Quick Capture via desktop keyboard shortcut
- **WHEN** the user presses `Cmd/Ctrl+K` or `Alt+N` on desktop (outside conflicting editable controls where appropriate)
- **THEN** the Quick Capture modal opens with focus placed directly in the primary text input

#### Scenario: Dismiss Quick Capture without saving
- **WHEN** the user presses Escape or taps Cancel/backdrop
- **THEN** the capture modal closes without creating any record

### Requirement: Multi-Mode Quick Capture Defaulting to Idea
The Quick Capture modal/sheet SHALL default to **Idea** mode with an optional stream selector (defaulting to General Inbox when unassigned), and SHALL provide fast mode tabs to switch to **Pending Handoff**, **Diary Note**, or **Calendar Event**.

#### Scenario: Capture a mid-day idea into General Inbox
- **WHEN** the user opens Quick Capture, types an idea without choosing a stream, and saves
- **THEN** an `ideas` record is created with `status = 'inbox'` and `stream_id = null`

#### Scenario: Capture a mid-day idea linked to a stream
- **WHEN** the user selects a stream in Quick Capture Idea mode and submits
- **THEN** the idea is created with `status = 'inbox'` linked to that `stream_id` and appears immediately in both the Ideas view and that stream's detail page

#### Scenario: Switch Quick Capture to Pending Handoff, Diary Note, or Calendar Event
- **WHEN** the user selects the Pending, Diary, or Event tab inside Quick Capture and submits valid input
- **THEN** the corresponding record is persisted directly to `handoff_items`, `diary_entries`, or `calendar_events` and the relevant views update immediately

### Requirement: Ideas Inbox Filtering and Management
The system SHALL provide an Ideas Inbox view (accessible from the authenticated shell and scoped per stream on `/projects/:streamId`) supporting filters for `Unassigned Inbox`, `All Active`, and `Archived`, plus editing, reassigning stream, archiving, restoring, and deleting ideas.

#### Scenario: Filter unassigned ideas
- **WHEN** the user selects the `Unassigned` filter in Ideas
- **THEN** only ideas with `status = 'inbox'` and `stream_id IS NULL` are listed

#### Scenario: Assign a stream to an inbox idea
- **WHEN** the user assigns a stream to an unassigned idea
- **THEN** the idea's `stream_id` updates and it appears inside that stream's detail page

#### Scenario: Archive and restore an idea
- **WHEN** the user archives an idea and later views the `Archived` filter
- **THEN** the archived idea appears under `Archived` and can be restored to `inbox`

#### Scenario: Delete an idea
- **WHEN** the user confirms deleting an idea
- **THEN** the idea is permanently removed from the database and disappears from the UI

### Requirement: Atomic One-Click Promotion to Pending Handoff
The system SHALL allow the user to promote an active idea into an `open` pending handoff item in a single action, atomically creating the `handoff_item` (copying `content` and `stream_id` with local `origin_date`), marking the idea `status = 'promoted'`, and linking `promoted_handoff_id`.

#### Scenario: Promote an idea to Pending Handoff
- **WHEN** the user clicks Promote to Pending on an idea with status `inbox`
- **THEN** a single atomic backend operation creates an `open` `handoff_item` with the same content and `stream_id`, sets the idea's status to `promoted`, links `promoted_handoff_id`, and displays the new item in Today's Pending Pickup queue

#### Scenario: Promoting an already-promoted idea is rejected cleanly
- **WHEN** a promotion request is issued for an idea that is not in `inbox` status
- **THEN** the operation fails gracefully without creating a duplicate `handoff_item` and refreshes the idea's displayed state
