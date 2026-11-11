import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": `${root}src`,
      /* The real "server-only" package throws when it is imported outside a
         React Server Component graph. The libraries under test are server
         modules by convention only, so the guard is stubbed out here. */
      "server-only": `${root}test/stubs/server-only.ts`,
    },
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
