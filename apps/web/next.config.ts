import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
import { resolve } from "node:path";

// Load monorepo root .env (same file used by the API)
loadEnvConfig(resolve(__dirname, "../.."));

const nextConfig: NextConfig = {
  transpilePackages: ["@wegrowhq/ui", "@wegrowhq/types"],
  output: "standalone",
};

export default nextConfig;
