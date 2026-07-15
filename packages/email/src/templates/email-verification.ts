import type { EmailVerificationEmailPayload } from "@wegrowhq/types";
import { renderEmailLayout } from "../layout/render-layout";
import type { EmailBrand, RenderedEmail } from "../layout/types";
import { defaultEmailBrand } from "../layout/types";

export interface EmailVerificationTemplateInput
  extends EmailVerificationEmailPayload {
  brand?: EmailBrand;
}

export function buildEmailVerificationEmail(
  input: EmailVerificationTemplateInput,
): RenderedEmail {
  const brand = input.brand ?? defaultEmailBrand;

  return renderEmailLayout(
    `Verify your ${brand.appName} email`,
    {
      preheader: "Confirm your email address to secure your account.",
      heading: "Verify your email",
      intro: `Hi ${input.displayName}, thanks for joining ${brand.appName}. Confirm your email address to finish setting up your account.`,
      paragraphs: [
        "This verification link expires in 24 hours. If you didn’t create an account, you can ignore this email.",
      ],
      cta: {
        label: "Verify email",
        href: input.verifyUrl,
      },
      linkFallback: {
        href: input.verifyUrl,
      },
      footerNote: "You're receiving this because an account was created with this email address.",
    },
    brand,
  );
}
