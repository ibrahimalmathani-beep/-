import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/sahab_test";
  if (existsSync("prisma/schema.prisma")) {
    execSync("npx prisma migrate deploy", {
      env: { ...process.env, DATABASE_URL: url },
      stdio: "inherit",
    });
  }
}
