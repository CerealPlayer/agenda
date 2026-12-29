import {
  QUERY_CACHE_STORAGE_KEY,
  TEST_USER_EMAIL,
  TEST_USER_PASSWORD,
} from "../support/commands";

describe("01 - Authentication, Session Persistence, and Cache Wipe", () => {
  before(() => {
    Cypress.session.clearAllSavedSessions();
    cy.task("ensureTestUser", {
      email: TEST_USER_EMAIL,
      password: TEST_USER_PASSWORD,
    });
  });

  beforeEach(() => {
    cy.clearAllLocalStorage();
  });

  it("redirects unauthenticated visitors from protected routes to /login and omits signup UI", () => {
    for (const protectedPath of ["/", "/projects", "/calendar"]) {
      cy.visit(protectedPath);
      cy.location("pathname").should("eq", "/login");
    }

    cy.contains("h1", "Agenda").should("be.visible");
    cy.contains("Private single-owner workspace").should("be.visible");
    cy.contains(/sign\s*up|register|create account|guest/i).should("not.exist");
  });

  it("shows an inline error for invalid credentials without leaving /login", () => {
    cy.visit("/login");
    cy.get("#login-email").type(TEST_USER_EMAIL);
    cy.get("#login-password").type("wrong-password-123");
    cy.contains("button", "Sign in").click();

    cy.get('[role="alert"]').should("be.visible");
    cy.location("pathname").should("eq", "/login");
  });

  it("signs in, persists session across reload, and wipes persisted query cache on sign out", () => {
    cy.visit("/login");
    cy.get("#login-email").type(TEST_USER_EMAIL);
    cy.get("#login-password").type(TEST_USER_PASSWORD);
    cy.contains("button", "Sign in").click();

    cy.location("pathname").should("eq", "/");
    cy.contains("h2", "Pending Pickup").should("be.visible");

    // Reload preserves the authenticated session.
    cy.reload();
    cy.location("pathname").should("eq", "/");
    cy.contains("h2", "Pending Pickup").should("be.visible");

    // Wait for TanStack Query's throttled localStorage persister (throttleTime: 1000).
    cy.window({ timeout: 10000 }).should((win) => {
      expect(win.localStorage.getItem(QUERY_CACHE_STORAGE_KEY)).to.be.a("string");
    });

    cy.get('[data-testid="desktop-sign-out"]').click();
    cy.location("pathname").should("eq", "/login");
    cy.window().should((win) => {
      expect(win.localStorage.getItem(QUERY_CACHE_STORAGE_KEY)).to.equal(null);
    });
  });
});
