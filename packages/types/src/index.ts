/**
 * WeGrowHQ design tokens — shared across app, site, and docs.
 * CSS variables are defined in @wegrowhq/ui/styles.css
 */
export const theme = {
  ink: "#111827",
  inkMuted: "#4b5563",
  inkSubtle: "#9ca3af",
  accent: "#1868db",
  accentHover: "#1457b8",
  accentSoft: "#eef4fd",
  accentMuted: "#a3c4f3",
  secondary: "#0f52b0",
  secondarySoft: "#e8f0fc",
  bg: "#ffffff",
  bgMuted: "#f9fafb",
  terminalBg: "#111827",
  terminalText: "#e5e7eb",
  terminalMuted: "#9ca3af",
} as const;

export type Theme = typeof theme;

export * from "./auth";
export * from "./audit";
export * from "./email";
export * from "./errors";
export * from "./issue";
export * from "./org";
export * from "./project";
export * from "./project-templates";
export * from "./rbac";

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  timestamp: string;
  checks: {
    database: "ok" | "error";
    cache: "ok" | "error";
    queue: "ok" | "error";
  };
}
