import type { PasswordResetEmailPayload } from "@wegrowhq/types";
import { renderEmailLayout } from "../layout/render-layout";
import type { EmailBrand, RenderedEmail } from "../layout/types";
import { defaultEmailBrand } from "../layout/types";

export interface PasswordResetTemplateInput extends PasswordResetEmailPayload {
  brand?: EmailBrand;
}

export function buildPasswordResetEmail(
  input: PasswordResetTemplateInput,
): RenderedEmail {
  const brand = input.brand ?? defaultEmailBrand;

  return renderEmailLayout(
    "Reset your WeGrowHQ password",
    {
      preheader: "Use the secure link below to choose a new password.",
      heading: "Reset your password",
      intro: `Hi ${input.displayName}, we received a request to reset the password for your ${brand.appName} account.`,
      paragraphs: [
        "Choose a new password using the button below. For your security, this link expires in 1 hour and can only be used once.",
        "If you didn't request a password reset, you can safely ignore this email — your password won't change.",
      ],
      cta: {
        label: "Reset password",
        href: input.resetUrl,
      },
      linkFallback: {
        href: input.resetUrl,
      },
      footerNote: "You're receiving this because a password reset was requested for your account.",
    },
    brand,
  );
}
