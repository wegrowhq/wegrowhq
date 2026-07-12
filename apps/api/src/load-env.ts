import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadEnv } from "dotenv";

const rootDir = resolve(__dirname, "../../..");

for (const file of [".env", ".env.example"]) {
  const envPath = resolve(rootDir, file);
  if (existsSync(envPath)) {
    loadEnv({ path: envPath, override: false });
  }
}
