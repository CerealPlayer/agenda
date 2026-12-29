import "./commands";

Cypress.on("uncaught:exception", (err) => {
  // Ignore React Router v7 dev-mode <Links> critical-CSS hydration mismatch
  // (stripped immediately after mount by HydratedRouter; absent in prod builds).
  if (
    err.message.includes("Hydration failed") &&
    err.message.includes("data-react-router-critical-css")
  ) {
    return false;
  }
  return undefined;
});
