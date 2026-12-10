import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The decoding and job tests were written against the v1 reading of the app; the default is v2 now
  // (lib/config.ts), so they pin the flag. test/v2.test.ts tests the defaults through resolveRealm.
  test: { env: { NEXT_PUBLIC_V2: "0" } },
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
});
