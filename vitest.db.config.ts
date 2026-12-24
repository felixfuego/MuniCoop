import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith("_test")) {
  // Estas pruebas borran datos: el nombre obliga a apuntar a una base hecha para eso.
  throw new Error("Define TEST_DATABASE_URL con una base cuyo nombre termine en _test.");
}

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/db/**/*.test.ts"],
    globalSetup: "tests/db/preparar.ts",
    env: { DATABASE_URL: url },
    // Todas usan la misma base.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
