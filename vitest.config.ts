import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Scheduling logic works in the runtime's local time zone. Pinning it makes
// the tests give the same answer on every laptop and in CI.
process.env.TZ = "America/Chicago";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
