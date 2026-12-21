import { execSync } from "node:child_process";

export default function globalSetup() {
  execSync("npx prisma migrate deploy", { env: { ...process.env }, stdio: "inherit" });
}
