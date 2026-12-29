import { QUERY_CACHE_STORAGE_KEY } from "../support/commands";
import { getLocalToday } from "../support/dates";

describe("06 - Mobile Viewport (390x844) and Offline Read-Only Mode", () => {
  beforeEach(() => {
    cy.loginAsTestUser();
    cy.resetTestData();
  });

  afterEach(() => {
    cy.setOfflineMode(false);
  });

  it("renders mobile bottom navigation, header Ideas badge, and Quick Capture FAB with no horizontal overflow", () => {
    cy.seedTestData({
      ideas: [{ content: "Unassigned mobile spark" }],
    });

    cy.viewport(390, 844);
    cy.visit("/");
    cy.contains("h2", "Pending Pickup").should("be.visible");

    // No horizontal overflow at 390x844.
    cy.window().should((win) => {
      expect(win.document.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
    });

    // Mobile bottom navigation across Today, Projects, Calendar.
    cy.get('nav[aria-label="Mobile navigation"]').within(() => {
      cy.contains("a", "Projects").click();
    });
    cy.location("pathname").should("eq", "/projects");
    cy.window().should((win) => {
      expect(win.document.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
    });

    cy.get('nav[aria-label="Mobile navigation"]').within(() => {
      cy.contains("a", "Calendar").click();
    });
    cy.location("pathname").should("eq", "/calendar");
    cy.window().should((win) => {
      expect(win.document.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
    });

    // Header Ideas Inbox link + badge count.
    cy.get('[data-testid="mobile-header-ideas"]')
      .should("be.visible")
      .and("contain.text", "1")
      .click();
    cy.location("pathname").should("eq", "/ideas");
    cy.contains('[data-testid="idea-item"]', "Unassigned mobile spark").should(
      "be.visible",
    );

    // Floating Quick Capture FAB captures a Pending item.
    cy.get('[data-testid="mobile-quick-capture-fab"]').should("be.visible").click();
    cy.get('[role="dialog"][aria-label="Quick Capture"]').within(() => {
      cy.get('[role="tab"]').contains("Pending").click();
      cy.get("textarea").type("Mobile captured task");
      cy.contains("button", "Add pending").click();
    });

    cy.get('[role="dialog"]').should("not.exist");

    // Navigate back to Today via bottom nav and verify saved pending item.
    cy.get('nav[aria-label="Mobile navigation"]').within(() => {
      cy.contains("a", "Today").click();
    });
    cy.location("pathname").should("eq", "/");
    cy.contains('[data-testid="pending-pickup-item"]', "Mobile captured task").should(
      "be.visible",
    );
  });

  it("shows offline banner, keeps cached reads readable, disables writes, and recovers on reconnect", () => {
    const today = getLocalToday();
    cy.seedTestData({
      handoffs: [{ content: "Cached offline item", origin_date: today }],
      diaryEntries: [{ entry_date: today, content: "Cached offline diary" }],
    });

    cy.visit("/");
    cy.contains('[data-testid="pending-pickup-item"]', "Cached offline item").should(
      "be.visible",
    );
    cy.contains('[data-testid="diary-entry-item"]', "Cached offline diary").should(
      "be.visible",
    );

    // Wait for TanStack Query's throttled localStorage persister (throttleTime: 1000).
    cy.window({ timeout: 10000 }).should((win) => {
      const cached = win.localStorage.getItem(QUERY_CACHE_STORAGE_KEY);
      expect(cached).to.be.a("string");
      expect(cached).to.include("Cached offline item");
    });

    // Disconnect via CDP + offline event.
    cy.setOfflineMode(true);

    cy.get('[data-testid="offline-banner"]')
      .should("be.visible")
      .and(
        "contain.text",
        "You're offline. Saving changes requires an internet connection.",
      );

    // Cached reads remain readable.
    cy.contains('[data-testid="pending-pickup-item"]', "Cached offline item").should(
      "be.visible",
    );
    cy.contains('[data-testid="diary-entry-item"]', "Cached offline diary").should(
      "be.visible",
    );

    // Write controls are disabled while offline.
    cy.get('input[placeholder="Add a pending item to check next..."]').should(
      "be.disabled",
    );
    cy.get('[data-testid="pending-pickup-section"] button[type="submit"]').should(
      "be.disabled",
    );
    cy.get('textarea[placeholder^="Write a log entry"]').should("be.disabled");
    cy.get('[data-testid="diary-log-section"] button[type="submit"]').should(
      "be.disabled",
    );

    // Reconnect and confirm writes resume cleanly.
    cy.setOfflineMode(false);
    cy.get('[data-testid="offline-banner"]').should("not.exist");
    cy.get('input[placeholder="Add a pending item to check next..."]')
      .should("not.be.disabled")
      .type("Back online item");
    cy.get('[data-testid="pending-pickup-section"]').contains("button", "Add").click();
    cy.contains('[data-testid="pending-pickup-item"]', "Back online item").should(
      "be.visible",
    );

    cy.reload();
    cy.contains('[data-testid="pending-pickup-item"]', "Back online item").should(
      "be.visible",
    );
  });
});
