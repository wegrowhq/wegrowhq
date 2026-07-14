import { emailTheme } from "../theme";
import { escapeHtml } from "../utils/escape";
import type {
  EmailBrand,
  EmailCta,
  EmailLayoutContent,
  RenderedEmail,
} from "./types";
import { defaultEmailBrand } from "./types";

function renderCtaButton(cta: EmailCta): string {
  const href = escapeHtml(cta.href);
  const label = escapeHtml(cta.label);

  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 28px 0;">
      <tr>
        <td style="border-radius: 8px; background-color: ${emailTheme.accent};">
          <a
            href="${href}"
            style="display: inline-block; padding: 14px 28px; font-family: ${emailTheme.fontFamily}; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;"
          >
            ${label}
          </a>
        </td>
      </tr>
    </table>
  `.trim();
}

function renderParagraphs(paragraphs: string[]): string {
  return paragraphs
    .map(
      (paragraph) => `
        <p style="margin: 0 0 16px; font-family: ${emailTheme.fontFamily}; font-size: 15px; line-height: 1.6; color: ${emailTheme.inkMuted};">
          ${escapeHtml(paragraph)}
        </p>
      `.trim(),
    )
    .join("\n");
}

function renderPlainText(
  subject: string,
  content: EmailLayoutContent,
  brand: EmailBrand,
): string {
  const lines = [
    content.heading,
    "",
    content.intro,
    ...(content.paragraphs ?? []),
    "",
  ];

  if (content.cta) {
    lines.push(`${content.cta.label}: ${content.cta.href}`, "");
  }

  if (content.linkFallback) {
    lines.push(
      `${content.linkFallback.label ?? "Or open this link"}: ${content.linkFallback.href}`,
      "",
    );
  }

  if (content.outro) {
    lines.push(content.outro, "");
  }

  if (content.footerNote) {
    lines.push(content.footerNote, "");
  }

  lines.push(
    "—",
    brand.appName,
    brand.appUrl,
  );

  if (brand.supportEmail) {
    lines.push(`Support: ${brand.supportEmail}`);
  }

  lines.push("", `Subject: ${subject}`);

  return lines.join("\n");
}

/**
 * Renders a branded HTML + plain-text email using table layout for client compatibility.
 */
export function renderEmailLayout(
  subject: string,
  content: EmailLayoutContent,
  brand: EmailBrand = defaultEmailBrand,
): RenderedEmail {
  const safeHeading = escapeHtml(content.heading);
  const safeIntro = escapeHtml(content.intro);
  const safePreheader = escapeHtml(content.preheader);
  const safeAppName = escapeHtml(brand.appName);
  const safeAppUrl = escapeHtml(brand.appUrl);
  const year = new Date().getFullYear();

  const paragraphsHtml = content.paragraphs?.length
    ? renderParagraphs(content.paragraphs)
    : "";

  const ctaHtml = content.cta ? renderCtaButton(content.cta) : "";

  const linkFallbackHtml = content.linkFallback
    ? `<p style="margin: 0 0 16px; font-family: ${emailTheme.fontFamily}; font-size: 13px; line-height: 1.6; color: ${emailTheme.inkSubtle};">
        ${escapeHtml(content.linkFallback.label ?? "If the button doesn't work, copy and paste this link into your browser:")}<br />
        <a href="${escapeHtml(content.linkFallback.href)}" style="color: ${emailTheme.accent}; text-decoration: none; word-break: break-all;">${escapeHtml(content.linkFallback.href)}</a>
      </p>`
    : "";

  const outroHtml = content.outro
    ? `<p style="margin: 0 0 16px; font-family: ${emailTheme.fontFamily}; font-size: 14px; line-height: 1.6; color: ${emailTheme.inkMuted};">${escapeHtml(content.outro)}</p>`
    : "";

  const footerNoteHtml = content.footerNote
    ? `<p style="margin: 0 0 12px; font-family: ${emailTheme.fontFamily}; font-size: 13px; line-height: 1.5; color: ${emailTheme.inkSubtle};">${escapeHtml(content.footerNote)}</p>`
    : "";

  const supportHtml = brand.supportEmail
    ? `<p style="margin: 0; font-family: ${emailTheme.fontFamily}; font-size: 13px; line-height: 1.5; color: ${emailTheme.inkSubtle};">
        Questions? <a href="mailto:${escapeHtml(brand.supportEmail)}" style="color: ${emailTheme.accent}; text-decoration: none;">${escapeHtml(brand.supportEmail)}</a>
      </p>`
    : "";

  const html = `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: ${emailTheme.bgMuted};">
    <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; color: transparent;">
      ${safePreheader}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: ${emailTheme.bgMuted}; padding: 32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="${emailTheme.maxWidth}" cellspacing="0" cellpadding="0" border="0" style="max-width: ${emailTheme.maxWidth}px; width: 100%;">
            <tr>
              <td style="padding-bottom: 24px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="width: 36px; height: 36px; border-radius: 10px; background: ${emailTheme.logoGradient}; text-align: center; vertical-align: middle;">
                      <span style="font-family: ${emailTheme.fontFamily}; font-size: 18px; font-weight: 800; color: #ffffff; line-height: 36px;">W</span>
                    </td>
                    <td style="padding-left: 12px; font-family: ${emailTheme.fontFamily}; font-size: 20px; font-weight: 800; letter-spacing: -0.02em; color: ${emailTheme.ink};">
                      ${safeAppName}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="background-color: ${emailTheme.bg}; border: 1px solid ${emailTheme.border}; border-radius: 16px; padding: 40px 32px; box-shadow: 0 1px 2px rgba(17, 24, 39, 0.04);">
                <h1 style="margin: 0 0 16px; font-family: ${emailTheme.fontFamily}; font-size: 24px; font-weight: 800; line-height: 1.3; letter-spacing: -0.02em; color: ${emailTheme.ink};">
                  ${safeHeading}
                </h1>
                <p style="margin: 0 0 16px; font-family: ${emailTheme.fontFamily}; font-size: 15px; line-height: 1.6; color: ${emailTheme.inkMuted};">
                  ${safeIntro}
                </p>
                ${paragraphsHtml}
                ${ctaHtml}
                ${linkFallbackHtml}
                ${outroHtml}
              </td>
            </tr>
            <tr>
              <td style="padding: 24px 8px 0; text-align: center;">
                ${footerNoteHtml}
                <p style="margin: 0 0 8px; font-family: ${emailTheme.fontFamily}; font-size: 13px; line-height: 1.5; color: ${emailTheme.inkSubtle};">
                  <a href="${safeAppUrl}" style="color: ${emailTheme.accent}; text-decoration: none; font-weight: 600;">${safeAppName}</a>
                  · © ${year} ${safeAppName}
                </p>
                ${supportHtml}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();

  return {
    subject,
    html,
    text: renderPlainText(subject, content, brand),
  };
}
