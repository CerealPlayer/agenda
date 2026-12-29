# Spec Delta

## Purpose

Models ongoing projects and personal life activities as unified color-coded streams with status lifecycle controls, pulse overview metrics, and cross-day detail timelines.

## ADDED Requirements

### Requirement: Unified Stream CRUD and Status Lifecycle
The system SHALL let the user create, edit, pause, archive, restore, and delete streams, where each stream has a `name`, a `kind` (`project` or `activity`), a `color`, an optional `description`, and a `status` (`active`, `paused`, or `archived`).

#### Scenario: Create a new project or activity stream
- **WHEN** the user submits a new stream with a non-empty name, chosen kind (`project` or `activity`), and color
- **THEN** the stream is persisted with status `active` and immediately appears in the Streams overview and stream selector dropdowns

#### Scenario: Edit stream metadata
- **WHEN** the user edits an existing stream's name, kind, color, or description and saves
- **THEN** the updated metadata persists and reflects across stream badges on Today, Ideas, and Calendar

#### Scenario: Pause, archive, and restore a stream
- **WHEN** the user changes a stream's status to `paused` or `archived`
- **THEN** the stream moves out of the default `active` list while retaining all linked items, and can later be restored to `active`

#### Scenario: Delete a stream with confirmation
- **WHEN** the user confirms deleting a stream
- **THEN** the stream is removed and its previously linked items remain available as unassigned records

#### Scenario: Empty stream name is rejected
- **WHEN** the user attempts to save a stream with a blank or whitespace-only name
- **THEN** the form prevents submission and displays an inline validation message

### Requirement: Streams Overview with Pulse Metrics and Filtering
The `/projects` route SHALL display streams filtered by `kind` (`all`, `project`, `activity`) and `status` (`active` by default, with a toggle or filter for `paused` and `archived`), showing each stream's open handoff count, active idea count, and derived last-touched date.

#### Scenario: Default overview shows active streams with counts
- **WHEN** the user opens `/projects`
- **THEN** all `active` projects and activities are listed with their color indicator, kind label, open handoff count, active idea count, and most recent activity date (or an indicator if never touched)

#### Scenario: Filter by kind
- **WHEN** the user selects `Projects` or `Activities` in the kind filter
- **THEN** only streams matching the selected kind remain visible

#### Scenario: View paused or archived streams
- **WHEN** the user switches the status filter to include `paused` or `archived`
- **THEN** matching inactive streams become visible and can be opened or restored

### Requirement: Stream Detail Cross-Day Timeline
The `/projects/:streamId` route SHALL aggregate all records linked to that stream into one view: open handoff items, recent completed handoff items, active ideas (with Promote and Archive actions), chronological diary entries, and upcoming calendar events.

#### Scenario: Open stream detail timeline
- **WHEN** the user selects a stream from `/projects` or clicks a stream badge
- **THEN** `/projects/:streamId` displays that stream's metadata along with its open handoff items, recent completed handoffs, active ideas, chronological diary entries, and upcoming calendar events

#### Scenario: Stream not found shows recovery state
- **WHEN** the user navigates to `/projects/:streamId` for a nonexistent or deleted stream ID
- **THEN** the view displays a clear not-found message with a link back to `/projects`

### Requirement: Inline Pre-Linked Creation on Stream Detail
The `/projects/:streamId` route SHALL let the user create a new handoff item, idea, diary entry, or calendar event directly from the stream page with that stream pre-selected.

#### Scenario: Add item directly inside a stream
- **WHEN** the user adds a handoff item, idea, diary entry, or calendar event from `/projects/:streamId`
- **THEN** the created record is saved with `stream_id` set to the current stream and appears immediately in the stream's timeline and corresponding global views
