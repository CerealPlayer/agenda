# Spec Delta

## Purpose

Powers the daily start-and-end workflow with a gap-proof rolling queue of pending handoff items, dated diary entries rendered with safe Markdown, completed-today tracking, past-day browsing, and an upcoming events strip.

## ADDED Requirements

### Requirement: Gap-Proof Pending Handoff Pickup Queue
The Today view (`/`) SHALL display all handoff items whose `status` is `open` regardless of how many days have passed since `origin_date`, including each item's optional stream badge and relative origin date label.

#### Scenario: Pending items survive multi-day gaps
- **WHEN** the user opens `/` on Tuesday after creating open handoff items on Friday (with no entries Sat-Mon)
- **THEN** Friday's open handoff items appear at the top of the Pending Pickup section labeled with their origin date and elapsed days (e.g., `From Fri, Dec 25 (4 days ago)`)

#### Scenario: Same-day pending items display today label
- **WHEN** the user creates a handoff item with today's local civil date
- **THEN** the item appears in the Pending Pickup section labeled `Added today`

#### Scenario: Empty pickup queue shows calm empty state
- **WHEN** no handoff items have `status = 'open'`
- **THEN** the Pending Pickup section renders a clear empty state inviting the user to add what they want to check next

### Requirement: Pending Handoff Lifecycle and Ordering
The system SHALL support creating, editing (content and stream), reordering, marking done, and dismissing handoff items, recording `origin_date` as the local civil date at creation and `resolved_at` / `resolved_date` when completed.

#### Scenario: Complete a pending handoff item
- **WHEN** the user marks an open handoff item as done
- **THEN** its status becomes `done`, `resolved_at` and local civil `resolved_date` are recorded, it leaves the open pickup queue, and it appears under Completed on today's date

#### Scenario: Dismiss a pending handoff item
- **WHEN** the user dismisses an open handoff item
- **THEN** its status becomes `dismissed` and it is removed from the open pickup queue without appearing in Completed today

#### Scenario: Edit content or stream tag
- **WHEN** the user edits an open handoff item's text or linked stream and saves
- **THEN** the updated content and stream badge persist and reflect on both `/` and the stream detail view

#### Scenario: Reorder open handoff items
- **WHEN** the user moves a handoff item up or down in priority order
- **THEN** the new `sort_order` persists and remains in that order after reloading

### Requirement: Daily Diary Log with Safe Markdown Rendering
The system SHALL let the user create, edit, and delete timestamped diary entries anchored to the selected local civil date (`entry_date`) with an optional stream tag, rendering plain text and Markdown formatting without executing or injecting raw HTML.

#### Scenario: Log a diary entry for the active date
- **WHEN** the user submits a diary entry with optional stream tag on the currently viewed date
- **THEN** the entry is saved with `entry_date` equal to that civil date and displayed chronologically in the day's log

#### Scenario: Safe Markdown rendering blocks raw HTML
- **WHEN** a diary entry contains Markdown (such as headings, lists, links, or bold text) alongside raw HTML tags like `<script>` or inline event handlers
- **THEN** the Markdown syntax renders as formatted content while raw HTML tags are sanitized/escaped and never executed

#### Scenario: Edit and delete an existing diary entry
- **WHEN** the user edits or confirms deleting a diary entry
- **THEN** the change persists and updates the daily log and linked stream history

### Requirement: Selected Date Navigation and Completed Items History
The Today view SHALL default to the current local civil date and provide Previous Day, Today, Next Day, and date picker navigation that loads the selected date's diary entries and items completed on that date (`resolved_date`) without hiding the active open handoff queue on Today.

#### Scenario: Browse a previous day's log and completed items
- **WHEN** the user navigates to a past date via Previous Day or the date picker
- **THEN** the diary log displays entries with `entry_date` matching that date and the Completed section displays handoff items with `resolved_date` matching that date

#### Scenario: Return to Today from a past date
- **WHEN** the user selects the Today button
- **THEN** the view returns to the current local civil date showing the full open Pending Pickup queue, today's diary entries, and items completed today

### Requirement: End-of-Day Wrap-Up Flow
The Today view SHALL provide a dedicated End-of-Day Wrap-Up section or panel that lets the user record a closing diary note and queue one or more pending handoff items for the next active working day.

#### Scenario: Wrap up the day with a note and next-day handoff
- **WHEN** the user opens Wrap-Up, enters a closing reflection and/or adds pending items, and saves
- **THEN** the closing diary entry is saved to today's civil date and each queued item is created as an `open` handoff item ready for pickup on the next active day

### Requirement: Today Upcoming Events Strip
The Today view SHALL include a compact Upcoming Events strip showing `calendar_events` occurring from the current local civil date through 7 days ahead, linking to `/calendar` for full management.

#### Scenario: Upcoming events appear within 7-day window
- **WHEN** calendar events exist between today and today + 7 days
- **THEN** the Upcoming strip on `/` displays them sorted chronologically with date, optional time or All day indicator, title, and stream badge

#### Scenario: Events beyond 7 days stay out of Today's strip
- **WHEN** an event's `event_date` is more than 7 days in the future or strictly in the past
- **THEN** it does not appear in Today's Upcoming strip (remaining accessible in `/calendar`)
