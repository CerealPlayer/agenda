import {
  addCivilDays,
  formatMonthHeading,
  formatShortCivilDate,
  getLocalToday,
  parseCivilDate,
  stepMonth,
} from "../support/dates";

describe("05 - Future Events Calendar and Upcoming Strip", () => {
  beforeEach(() => {
    cy.loginAsTestUser();
    cy.resetTestData();
  });

  it("validates times, creates all-day and timed events, syncs Today upcoming strip, navigates months, edits, and deletes", () => {
    const today = getLocalToday();
    const { year, month } = parseCivilDate(today);
    const inTwoDays = addCivilDays(today, 2);
    const inFourDays = addCivilDays(today, 4);
    const currentHeading = formatMonthHeading(year, month);
    const nextMonth = stepMonth(year, month, 1);
    const nextHeading = formatMonthHeading(nextMonth.year, nextMonth.month);

    cy.seedTestData({
      streams: [{ key: "health", name: "Health", kind: "activity", color: "#059669" }],
    });

    cy.visit("/calendar");
    cy.contains("h1", "Calendar").should("be.visible");

    // Validation: end_time earlier than start_time.
    cy.contains("button", "New Event").click();
    cy.get('[role="dialog"]').within(() => {
      cy.get("#event-title").type("Dentist");
      cy.get("#event-date").clear().type(inTwoDays);
      cy.get('input[type="checkbox"]').uncheck();
      cy.get("#event-start").clear().type("14:00");
      cy.get("#event-end").clear().type("13:00");
      cy.contains("button", "Add event").click();
      cy.contains("End time cannot be earlier than start time.").should("be.visible");

      // Fix time range and link stream.
      cy.get("#event-end").clear().type("15:00");
      cy.get("#event-stream").select("Health (activity)");
      cy.contains("button", "Add event").click();
    });

    cy.get('[role="dialog"]').should("not.exist");

    // Create all-day event within the next 7 civil days.
    cy.contains("button", "New Event").click();
    cy.get('[role="dialog"]').within(() => {
      cy.get("#event-title").type("Annual Checkup");
      cy.get("#event-date").clear().type(inFourDays);
      cy.contains("button", "Add event").click();
    });

    cy.get('[data-testid="upcoming-agenda"]')
      .should("contain.text", "Dentist")
      .and("contain.text", "14:00 - 15:00")
      .and("contain.text", "Annual Checkup")
      .and("contain.text", "All day");

    // Selecting the day cell shows Dentist in Selected Day panel (when in current month grid).
    const twoDaysLabel = formatShortCivilDate(inTwoDays, { includeYear: true });
    cy.get(`[role="grid"] button[aria-label^="${twoDaysLabel}"]`).click();
    cy.get('[data-testid="selected-day-events"]').should("contain.text", "Dentist");

    // Month navigation.
    cy.contains("h2", currentHeading).should("be.visible");
    cy.get('button[aria-label="Next Month"]').click();
    cy.contains("h2", nextHeading).should("be.visible");
    cy.get('button[aria-label="Previous Month"]').click();
    cy.contains("h2", currentHeading).should("be.visible");
    cy.get('button[aria-label="Next Month"]').click().click();
    cy.contains("button", "Today").click();
    cy.contains("h2", currentHeading).should("be.visible");

    // Verify both appear in Today's Upcoming (7 days) strip.
    cy.visit("/");
    cy.get('[data-testid="upcoming-strip"]')
      .should("contain.text", "Dentist")
      .and("contain.text", "14:00 - 15:00")
      .and("contain.text", "Annual Checkup")
      .and("contain.text", "All day");

    // Edit then delete event on Calendar.
    cy.visit("/calendar");
    cy.get('[data-testid="upcoming-agenda"]').contains("button", "Dentist").click();
    cy.get('[role="dialog"]').within(() => {
      cy.get("#event-title").clear().type("Dentist Cleaning");
      cy.contains("button", "Save changes").click();
    });

    cy.get('[data-testid="upcoming-agenda"]').should("contain.text", "Dentist Cleaning");

    cy.get('[data-testid="upcoming-agenda"]')
      .contains("button", "Dentist Cleaning")
      .click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("button", "Delete").click();
      cy.contains("Confirm Delete").click();
    });

    cy.get('[data-testid="upcoming-agenda"]').should("not.contain.text", "Dentist Cleaning");

    cy.visit("/");
    cy.get('[data-testid="upcoming-strip"]')
      .should("not.contain.text", "Dentist Cleaning")
      .and("contain.text", "Annual Checkup");
  });
});
