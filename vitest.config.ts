import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // server-only throws outside a Server Component; stub it for node tests.
      "server-only": new URL("./tests/stubs/empty.ts", import.meta.url).pathname,
      "@": new URL("./", import.meta.url).pathname,
    },
  },
});
