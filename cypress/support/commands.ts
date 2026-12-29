import type { SeedTestDataInput, SeedTestDataResult } from "./supabase-admin";

export const TEST_USER_EMAIL = "e2e@agenda.local";
export const TEST_USER_PASSWORD = "AgendaE2ePassword!2026";
export const QUERY_CACHE_STORAGE_KEY = "personal-diary-pwa-query-cache-v1";

type SeedFixtures = Omit<SeedTestDataInput, "email">;

let clearQueryCacheOnNextLoad = false;

Cypress.on("window:before:load", (win) => {
  if (clearQueryCacheOnNextLoad) {
    win.localStorage.removeItem(QUERY_CACHE_STORAGE_KEY);
    clearQueryCacheOnNextLoad = false;
  }
});

function hasSupabaseAuthToken(storage: Storage): boolean {
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && /^sb-.*-auth-token$/.test(key)) {
      const value = storage.getItem(key);
      if (value && value.includes("access_token")) {
        return true;
      }
    }
  }
  return false;
}

Cypress.Commands.add("loginAsTestUser", () => {
  cy.session(
    ["e2e-user", TEST_USER_EMAIL],
    () => {
      cy.task("ensureTestUser", {
        email: TEST_USER_EMAIL,
        password: TEST_USER_PASSWORD,
      });
      cy.visit("/login");
      cy.get("#login-email").clear().type(TEST_USER_EMAIL);
      cy.get("#login-password").clear().type(TEST_USER_PASSWORD);
      cy.contains("button", "Sign in").click();
      cy.location("pathname").should("eq", "/");
      cy.contains("h2", "Pending Pickup").should("be.visible");
    },
    {
      validate() {
        cy.visit("/");
        cy.location("pathname").should("eq", "/");
        cy.window().should((win) => {
          expect(hasSupabaseAuthToken(win.localStorage)).to.equal(true);
        });
      },
    },
  );
});

Cypress.Commands.add("resetTestData", () => {
  cy.task("resetTestUserData", { email: TEST_USER_EMAIL });
  cy.window({ log: false }).then((win) => {
    const baseUrl = Cypress.config("baseUrl");
    if (baseUrl && win.location.origin === baseUrl) {
      win.localStorage.removeItem(QUERY_CACHE_STORAGE_KEY);
      clearQueryCacheOnNextLoad = false;
    } else {
      clearQueryCacheOnNextLoad = true;
    }
  });
});

Cypress.Commands.add("seedTestData", (fixtures: SeedFixtures) => {
  return cy.task<SeedTestDataResult>("seedTestData", {
    email: TEST_USER_EMAIL,
    ...fixtures,
  });
});

Cypress.Commands.add("setOfflineMode", (offline: boolean) => {
  cy.then(() =>
    Cypress.automation("remote:debugger:protocol", {
      command: "Network.emulateNetworkConditions",
      params: offline
        ? {
            offline: true,
            latency: 0,
            downloadThroughput: 0,
            uploadThroughput: 0,
          }
        : {
            offline: false,
            latency: 0,
            downloadThroughput: -1,
            uploadThroughput: -1,
          },
    }),
  );
  cy.window({ log: false }).then((win) => {
    win.dispatchEvent(new win.Event(offline ? "offline" : "online"));
  });
});

declare global {
  namespace Cypress {
    interface Chainable {
      loginAsTestUser(): Chainable<void>;
      resetTestData(): Chainable<void>;
      seedTestData(fixtures: SeedFixtures): Chainable<SeedTestDataResult>;
      setOfflineMode(offline: boolean): Chainable<void>;
    }
  }
}

export {};
