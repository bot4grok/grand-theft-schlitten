import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/grand-theft-schlitten/",
  build: {
    chunkSizeWarningLimit: 650,
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
