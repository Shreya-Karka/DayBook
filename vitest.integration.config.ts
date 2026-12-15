import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Integration tests: real code against a real Postgres database.
 * Run with `npm run test:int`. DATABASE_URL must point at a throwaway
 * database that already has the migrations (`npx prisma migrate deploy`).
 */
process.env.TZ = "America/Chicago";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/stubs/server-only.ts", import.meta.url)),
      "next-intl/server": fileURLToPath(
        new URL("./test/stubs/next-intl-server.ts", import.meta.url),
      ),
    },
  },
  test: {
    include: ["test/integration/**/*.int.test.ts"],
    environment: "node",
    // One file at a time: the files share one database.
    fileParallelism: false,
  },
});
