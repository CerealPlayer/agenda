describe("03 - Daily Rhythm, Quick Capture, Idea Promotion RPC, and Wrap-Up", () => {
  beforeEach(() => {
    cy.loginAsTestUser();
    cy.resetTestData();
  });

  it("runs the full daily loop from Ctrl+K idea capture through RPC promotion, diary XSS safety, and wrap-up", () => {
    cy.seedTestData({
      streams: [{ key: "product", name: "Product", kind: "project", color: "#4338CA" }],
    });

    cy.visit("/");
    cy.contains("h2", "Pending Pickup").should("be.visible");

    // Open Quick Capture with Ctrl+K and capture an unassigned idea.
    cy.document().trigger("keydown", { key: "k", ctrlKey: true, bubbles: true });
    cy.get('[role="dialog"][aria-label="Quick Capture"]').within(() => {
      cy.contains('[role="tab"]', "Idea").should("have.attr", "aria-selected", "true");
      cy.get("textarea").type("Draft onboarding checklist");
      cy.contains("button", "Save idea").click();
    });

    cy.get('[data-testid="desktop-nav-ideas"]').should("contain.text", "1");

    // Triage on /ideas: assign stream, switch to All Active, promote via real RPC.
    cy.get('[data-testid="desktop-nav-ideas"]').click();
    cy.location("pathname").should("eq", "/ideas");

    cy.contains('[data-testid="idea-item"]', "Draft onboarding checklist")
      .find('select[aria-label="Change stream"]')
      .select("Product");

    // Assigning a stream moves the idea out of Unassigned Inbox into All Active.
    cy.get('[role="tablist"][aria-label="Ideas filter"]')
      .contains("button", "All Active")
      .click();

    cy.contains('[data-testid="idea-item"]', "Draft onboarding checklist")
      .contains("button", "Promote to Pending")
      .click();

    cy.contains('[role="status"]', "Promoted to Pending Pickup on Today.").should(
      "be.visible",
    );
    cy.contains('[data-testid="idea-item"]', "Draft onboarding checklist").should(
      "not.exist",
    );

    // Return to Today and verify promoted handoff carries the Product badge.
    cy.visit("/");
    cy.contains('[data-testid="pending-pickup-item"]', "Draft onboarding checklist")
      .should("be.visible")
      .and("contain.text", "Product");

    // Add two inline pending items.
    cy.get('input[placeholder="Add a pending item to check next..."]').type("Review PRs");
    cy.get('[data-testid="pending-pickup-section"]').contains("button", "Add").click();
    cy.contains('[data-testid="pending-pickup-item"]', "Review PRs").should("be.visible");

    cy.get('input[placeholder="Add a pending item to check next..."]').type("Clean desk");
    cy.get('[data-testid="pending-pickup-section"]').contains("button", "Add").click();
    cy.contains('[data-testid="pending-pickup-item"]', "Clean desk").should("be.visible");

    // Edit "Review PRs" -> "Review urgent PRs".
    cy.contains('[data-testid="pending-pickup-item"]', "Review PRs")
      .find('button[aria-label="Edit pending item"]')
      .click();
    cy.get('[data-testid="pending-pickup-item"] input[type="text"]')
      .clear()
      .type("Review urgent PRs");
    cy.get('[data-testid="pending-pickup-item"]').contains("button", "Save").click();
    cy.contains('[data-testid="pending-pickup-item"]', "Review urgent PRs").should(
      "be.visible",
    );

    // Reorder: Move down index 0, then Move up index 2.
    cy.contains('[data-testid="pending-pickup-item"]', "Draft onboarding checklist")
      .find('button[aria-label="Move down"]')
      .click();
    cy.get('[data-testid="pending-pickup-item"]').should(($items) => {
      const texts = [...$items].map((el) => el.querySelector("p")?.textContent);
      expect(texts).to.deep.equal([
        "Review urgent PRs",
        "Draft onboarding checklist",
        "Clean desk",
      ]);
    });

    cy.contains('[data-testid="pending-pickup-item"]', "Clean desk")
      .find('button[aria-label="Move up"]')
      .click();
    cy.get('[data-testid="pending-pickup-item"]').should(($items) => {
      const texts = [...$items].map((el) => el.querySelector("p")?.textContent);
      expect(texts).to.deep.equal([
        "Review urgent PRs",
        "Clean desk",
        "Draft onboarding checklist",
      ]);
    });

    // Wait briefly for reorder PATCH requests before reloading and verifying persistence.
    cy.wait(300);
    cy.reload();
    cy.get('[data-testid="pending-pickup-item"]')
      .should("have.length", 3)
      .should(($items) => {
        const texts = [...$items].map((el) => el.querySelector("p")?.textContent);
        expect(texts).to.deep.equal([
          "Review urgent PRs",
          "Clean desk",
          "Draft onboarding checklist",
        ]);
      });

    // Complete one item -> moves to Completed Today.
    cy.get('button[aria-label=\'Mark "Draft onboarding checklist" done\']').click();
    cy.get('[data-testid="completed-section"]').should(
      "contain.text",
      "Draft onboarding checklist",
    );
    cy.get('[data-testid="pending-pickup-section"]').should(
      "not.contain.text",
      "Draft onboarding checklist",
    );

    // Dismiss another item -> leaves open queue and does not appear in Completed.
    cy.contains('[data-testid="pending-pickup-item"]', "Clean desk")
      .find('button[aria-label="Dismiss pending item"]')
      .click();
    cy.get('[data-testid="pending-pickup-section"]').should(
      "not.contain.text",
      "Clean desk",
    );
    cy.get('[data-testid="completed-section"]').should(
      "not.contain.text",
      "Clean desk",
    );

    // Diary Log CRUD + Markdown XSS safety.
    cy.get('[data-testid="diary-log-section"]').within(() => {
      cy.get('textarea[placeholder^="Write a log entry"]').type(
        "**Shipped** v1 <script>window.__xss=true</script>",
      );
      cy.contains("button", "Log entry").click();

      cy.get('[data-testid="diary-entry-item"]').should("have.length", 1);
      cy.get('[data-testid="diary-entry-item"] strong').should("contain.text", "Shipped");
      cy.get('[data-testid="diary-entry-item"] script').should("not.exist");
    });
    cy.window().should((win) => {
      expect((win as unknown as { __xss?: boolean }).__xss).to.equal(undefined);
    });

    cy.get('[data-testid="diary-entry-item"]').within(() => {
      cy.get('button[aria-label="Edit diary entry"]').click();
      cy.get("textarea").clear().type("**Shipped** v1 and verified.");
      cy.contains("button", "Save").click();
      cy.contains("v1 and verified.").should("be.visible");

      cy.get('button[aria-label="Delete diary entry"]').click();
      cy.contains("button", "Delete").click();
    });
    cy.get('[data-testid="diary-entry-item"]').should("not.exist");

    // End-of-Day Wrap-Up.
    cy.contains("button", "End-of-Day Wrap-Up").click();
    cy.get('[data-testid="wrapup-panel"]').within(() => {
      cy.get("#wrapup-note").type("Solid progress today.");
      cy.get('input[placeholder="Pending item #1..."]').type(
        "Start analytics dashboard",
      );
      cy.contains("button", "Add another").click();
      cy.get('input[placeholder="Pending item #2..."]').type("Email beta testers");
      cy.contains("button", "Save Wrap-Up").click();
    });

    cy.contains('[role="status"]', "Day wrapped up!").should("be.visible");
    cy.get('[data-testid="diary-log-section"]').should(
      "contain.text",
      "Solid progress today.",
    );
    cy.get('[data-testid="pending-pickup-section"]')
      .should("contain.text", "Start analytics dashboard")
      .and("contain.text", "Email beta testers");
  });
});
