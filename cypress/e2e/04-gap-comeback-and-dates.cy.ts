import { addCivilDays, getLocalToday } from "../support/dates";

describe("04 - Gap-Proof Comeback and Civil Date Navigation", () => {
  beforeEach(() => {
    cy.loginAsTestUser();
    cy.resetTestData();
  });

  it("surfaces 4-day-old carried-over handoffs and switches diary dates without losing Pending Pickup", () => {
    const today = getLocalToday();
    const yesterday = addCivilDays(today, -1);
    const fourDaysAgo = addCivilDays(today, -4);
    const threeDaysAgo = addCivilDays(today, -3);

    cy.seedTestData({
      handoffs: [
        {
          content: "Follow up with accountant",
          status: "open",
          origin_date: fourDaysAgo,
        },
        {
          content: "Paid invoice",
          status: "done",
          origin_date: yesterday,
          resolved_date: yesterday,
          resolved_at: new Date().toISOString(),
        },
      ],
      diaryEntries: [
        {
          entry_date: fourDaysAgo,
          content: "Wrapped up tax docs",
        },
      ],
    });

    cy.visit("/");
    cy.contains('[data-testid="pending-pickup-item"]', "Follow up with accountant")
      .should("be.visible")
      .and("contain.text", "4 days ago");

    // Previous Day shows yesterday's completed item while keeping Pending Pickup visible.
    cy.get('[data-testid="desktop-date-controls"]')
      .find('button[aria-label="Previous Day"]')
      .click();
    cy.get('[data-testid="completed-section"]').should("contain.text", "Paid invoice");
    cy.get('[data-testid="pending-pickup-section"]').should(
      "contain.text",
      "Follow up with accountant",
    );

    // Date picker jumps to 4 days ago and loads historical diary entry.
    cy.get('[data-testid="desktop-date-controls"]')
      .find('input[aria-label="Select diary date"]')
      .clear()
      .type(fourDaysAgo);
    cy.get('[data-testid="diary-log-section"]').should(
      "contain.text",
      "Wrapped up tax docs",
    );
    cy.get('[data-testid="pending-pickup-section"]').should(
      "contain.text",
      "Follow up with accountant",
    );

    // Next Day advances by one civil day.
    cy.get('[data-testid="desktop-date-controls"]')
      .find('button[aria-label="Next Day"]')
      .click();
    cy.get('[data-testid="desktop-date-controls"]')
      .find('input[aria-label="Select diary date"]')
      .should("have.value", threeDaysAgo);

    // Back to Today returns to local today and hides Back to Today button.
    cy.get('[data-testid="desktop-date-controls"]')
      .contains("button", "Back to Today")
      .click();
    cy.get('[data-testid="desktop-date-controls"]')
      .find('input[aria-label="Select diary date"]')
      .should("have.value", today);
    cy.get('[data-testid="desktop-date-controls"]')
      .contains("button", "Back to Today")
      .should("not.exist");
    cy.get('[data-testid="pending-pickup-section"]').should(
      "contain.text",
      "Follow up with accountant",
    );
  });
});
