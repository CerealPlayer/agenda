import path from "node:path";
import { generateSW } from "workbox-build";

const clientDir = path.resolve("build/client");
const swDest = path.join(clientDir, "sw.js");

const { count, size, warnings } = await generateSW({
  globDirectory: clientDir,
  globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
  swDest,
  navigateFallback: "/index.html",
  navigateFallbackDenylist: [/^\/api\//, /^\/sw\.js$/, /^\/manifest\.webmanifest$/, /^\/workbox-/],
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  runtimeCaching: [
    {
      urlPattern: ({ url }) => url.hostname.endsWith("supabase.co"),
      handler: "NetworkOnly",
    },
  ],
});

if (warnings.length > 0) {
  console.warn("Workbox warnings:", warnings);
}

console.log(
  `Generated build/client/sw.js precaching ${count} files (${(size / 1024).toFixed(1)} KB)`,
);
