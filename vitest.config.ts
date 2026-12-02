import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": new URL(".", import.meta.url).pathname } },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 30000, fileParallelism: false },
});
