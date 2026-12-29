import { defineConfig } from "cypress";
import {
  ensureTestUser,
  resetTestUserData,
  seedTestData,
  type EnsureTestUserInput,
  type ResetTestUserDataInput,
  type SeedTestDataInput,
} from "./cypress/support/supabase-admin";

export default defineConfig({
  e2e: {
    baseUrl: "http://127.0.0.1:5173",
    specPattern: "cypress/e2e/**/*.cy.ts",
    supportFile: "cypress/support/e2e.ts",
    viewportWidth: 1280,
    viewportHeight: 800,
    video: false,
    defaultCommandTimeout: 10000,
    setupNodeEvents(on) {
      on("task", {
        ensureTestUser(input: EnsureTestUserInput) {
          return ensureTestUser(input);
        },
        resetTestUserData(input: ResetTestUserDataInput) {
          return resetTestUserData(input);
        },
        seedTestData(input: SeedTestDataInput) {
          return seedTestData(input);
        },
      });
    },
  },
});
