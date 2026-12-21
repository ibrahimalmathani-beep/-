import { defineConfig } from "@playwright/test";

const E2E_DB = process.env.E2E_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/sahab_e2e";
process.env.DATABASE_URL = E2E_DB;
const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  use: { baseURL: `http://localhost:${PORT}`, locale: "ar-SA", viewport: { width: 400, height: 860 } },
  globalSetup: "./e2e/global-setup.ts",
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { DATABASE_URL: E2E_DB, STORAGE_DIR: "/tmp/sahab-e2e-storage", APP_URL: `http://localhost:${PORT}`, SESSION_SECURE: "false" },
  },
});
