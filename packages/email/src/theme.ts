import { theme } from "@wegrowhq/types";

/** Email-safe design tokens aligned with app, site, and docs. */
export const emailTheme = {
  ink: theme.ink,
  inkMuted: theme.inkMuted,
  inkSubtle: theme.inkSubtle,
  accent: theme.accent,
  accentHover: theme.accentHover,
  accentSoft: theme.accentSoft,
  secondary: theme.secondary,
  bg: theme.bg,
  bgMuted: theme.bgMuted,
  border: "rgba(17, 24, 39, 0.08)",
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  logoGradient: `linear-gradient(135deg, ${theme.accent}, ${theme.secondary})`,
  maxWidth: 600,
} as const;
