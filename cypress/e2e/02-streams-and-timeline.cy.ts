describe("02 - Streams Lifecycle, Unified Timeline, and Non-Destructive Deletion", () => {
  beforeEach(() => {
    cy.loginAsTestUser();
    cy.resetTestData();
  });

  it("validates blank names, creates/filters/archives/restores streams, and preserves linked records on delete", () => {
    cy.visit("/projects");
    cy.contains("h1", "Projects & Activities").should("be.visible");

    // Blank name validation.
    cy.contains("button", "New Stream").click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("button", "Create").click();
      cy.contains("Please enter a name for this stream.").should("be.visible");

      // Create project stream.
      cy.get("#stream-name").type("Launch Website");
      cy.contains("button", "project").click();
      cy.get("#stream-desc").type("Public marketing site");
      cy.contains("button", "Create").click();
    });

    cy.get('[data-testid="stream-card"]').should("have.length", 1);
    cy.contains('[data-testid="stream-card"]', "Launch Website").should("be.visible");

    // Create activity stream.
    cy.contains("button", "New Stream").click();
    cy.get('[role="dialog"]').within(() => {
      cy.get("#stream-name").type("Morning Running");
      cy.contains("button", "activity").click();
      cy.contains("button", "Create").click();
    });

    cy.get('[data-testid="stream-card"]').should("have.length", 2);

    // Kind filters.
    cy.get('[aria-label="Filter by kind"]').contains("button", "Projects").click();
    cy.get('[data-testid="stream-card"]').should("have.length", 1);
    cy.contains('[data-testid="stream-card"]', "Launch Website").should("be.visible");

    cy.get('[aria-label="Filter by kind"]').contains("button", "Activities").click();
    cy.get('[data-testid="stream-card"]').should("have.length", 1);
    cy.contains('[data-testid="stream-card"]', "Morning Running").should("be.visible");

    cy.get('[aria-label="Filter by kind"]').contains("button", "All").click();
    cy.get('[data-testid="stream-card"]').should("have.length", 2);

    // Archive and restore persistence.
    cy.get('button[aria-label="Archive Morning Running"]').click();
    cy.contains('[data-testid="stream-card"]', "Morning Running").should("not.exist");

    cy.get('[aria-label="Filter by status"]')
      .contains("button", "Paused & Archived")
      .click();
    cy.contains('[data-testid="stream-card"]', "Morning Running").should("be.visible");

    cy.reload();
    cy.get('[aria-label="Filter by status"]')
      .contains("button", "Paused & Archived")
      .click();
    cy.contains('[data-testid="stream-card"]', "Morning Running").should("be.visible");

    cy.get('button[aria-label="Restore Morning Running"]').click();
    cy.get('[aria-label="Filter by status"]').contains("button", "Active").click();
    cy.contains('[data-testid="stream-card"]', "Morning Running").should("be.visible");

    // Open unified stream detail timeline for Launch Website.
    cy.contains('[data-testid="stream-card"] a', "Launch Website").click();
    cy.location("pathname").should("match", /^\/projects\/.+/);
    cy.contains("h1", "Launch Website").should("be.visible");

    // Create linked Pending Handoff.
    cy.get('input[placeholder*="pending item linked to Launch Website"]').type(
      "Ship landing page",
    );
    cy.contains("button", "Add to Launch Website").click();
    cy.contains("Ship landing page").should("be.visible");

    // Create linked Idea.
    cy.contains("button", /^Idea$/).click();
    cy.get('input[placeholder*="idea linked to Launch Website"]').type(
      "Add dark mode toggle",
    );
    cy.contains("button", "Add to Launch Website").click();
    cy.contains("Add dark mode toggle").should("be.visible");

    // Create linked Diary Note.
    cy.contains("button", "Diary Note").click();
    cy.get('input[placeholder*="diary note linked to Launch Website"]').type(
      "Finalized hero layout",
    );
    cy.contains("button", "Add to Launch Website").click();
    cy.contains("Finalized hero layout").should("be.visible");

    // Create linked Calendar Event.
    cy.contains("button", "Add Event").click();
    cy.get('[role="dialog"]').within(() => {
      cy.get("#event-title").type("Go Live");
      cy.contains("button", "Add event").click();
    });
    cy.contains("Go Live").should("be.visible");

    // Delete stream with confirmation.
    cy.contains("button", "Edit").click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("button", "Delete").click();
      cy.contains("Confirm Delete").click();
    });

    cy.location("pathname").should("eq", "/projects");
    cy.contains('[data-testid="stream-card"]', "Launch Website").should("not.exist");

    // Verify linked records survived as unassigned (ON DELETE SET NULL).
    cy.visit("/");
    cy.get('[data-testid="pending-pickup-section"]').within(() => {
      cy.contains("Ship landing page").should("be.visible");
      cy.contains("Launch Website").should("not.exist");
    });
    cy.get('[data-testid="diary-log-section"]').within(() => {
      cy.contains("Finalized hero layout").should("be.visible");
      cy.contains("Launch Website").should("not.exist");
    });

    cy.visit("/ideas");
    cy.get('[data-testid="idea-item"]').should("contain.text", "Add dark mode toggle");

    cy.visit("/calendar");
    cy.get('[data-testid="selected-day-events"]').should("contain.text", "Go Live");
    cy.get('[data-testid="upcoming-agenda"]').should("contain.text", "Go Live");
  });
});
