# Spec Delta

## Purpose

Provides a responsive month grid and agenda calendar for tracking one-off all-day and timed future events with optional stream tags and timezone-safe civil dates.

## ADDED Requirements

### Requirement: Responsive Month Grid and Agenda View
The `/calendar` route SHALL display a month grid showing colored event indicators on days with events alongside a Selected Day and Upcoming Agenda panel, adapting cleanly between mobile and desktop viewports.

#### Scenario: Navigate across months
- **WHEN** the user clicks Previous Month, Next Month, or Today on `/calendar`
- **THEN** the month grid updates to show the requested month's days and event indicators

#### Scenario: Select a day to inspect its events
- **WHEN** the user clicks or taps a date cell in the month grid
- **THEN** the Selected Day panel displays all events matching that civil `event_date` and allows adding a new event pre-filled with that date

### Requirement: One-Off Calendar Event CRUD
The system SHALL let the user create, edit, and delete one-off `calendar_events` containing a required `title`, required civil `event_date` (`YYYY-MM-DD`), an `all_day` flag (defaulting to `true`), optional `start_time` and `end_time` (`HH:MM`) when `all_day` is `false`, optional `stream_id`, and optional `notes`.

#### Scenario: Create an all-day future event
- **WHEN** the user submits a new event with a title and `event_date` while `all_day` is enabled
- **THEN** the event is saved with `all_day = true`, null `start_time`/`end_time`, and appears on that exact date in `/calendar`, Today's Upcoming strip (if within 7 days), and the linked stream page

#### Scenario: Create a timed future event with validation
- **WHEN** the user disables `all_day` and enters a `start_time` and optional `end_time`
- **THEN** the system rejects submission if `end_time` is provided before `start_time`, and otherwise persists the timed event and displays its formatted time range

#### Scenario: Edit or delete an existing event
- **WHEN** the user updates an event's title, date, time, notes, or stream, or confirms deletion
- **THEN** the change persists across `/calendar`, Today's Upcoming strip, and the linked stream detail view

### Requirement: Timezone-Safe Civil Dates and Chronological Sorting
The system SHALL store and compare event dates as civil `YYYY-MM-DD` strings without UTC conversion shifts, and SHALL sort events by `event_date ASC`, `all_day DESC`, and `start_time ASC NULLS LAST`.

#### Scenario: Event date stays identical across timezones
- **WHEN** an all-day or timed event is saved for `2027-01-15` and viewed from browsers in negative or positive UTC offsets (e.g., UTC-8 or UTC+14)
- **THEN** the event renders on `2027-01-15` in every timezone without shifting to an adjacent day

#### Scenario: Same-day events sort all-day first then by start time
- **WHEN** a single day contains an all-day event, a 14:30 event, and a 09:00 event
- **THEN** they appear in order: all-day event first, 09:00 event second, and 14:30 event third
