import type { OrganizationInviteEmailPayload } from "@wegrowhq/types";
import { renderEmailLayout } from "../layout/render-layout";
import type { EmailBrand, RenderedEmail } from "../layout/types";
import { defaultEmailBrand } from "../layout/types";

export interface OrganizationInviteTemplateInput
  extends OrganizationInviteEmailPayload {
  brand?: EmailBrand;
}

export function buildOrganizationInviteEmail(
  input: OrganizationInviteTemplateInput,
): RenderedEmail {
  const brand = input.brand ?? defaultEmailBrand;

  return renderEmailLayout(
    `Join ${input.organizationName} on ${brand.appName}`,
    {
      preheader: `${input.inviterName} invited you to ${input.organizationName}.`,
      heading: "You're invited",
      intro: `${input.inviterName} invited you to join ${input.organizationName} on ${brand.appName} as ${input.role}.`,
      paragraphs: [
        "Accept the invitation using the button below. This link expires in 7 days.",
        "If you weren’t expecting this email, you can ignore it.",
      ],
      cta: {
        label: "Accept invitation",
        href: input.inviteUrl,
      },
      linkFallback: {
        href: input.inviteUrl,
      },
      footerNote: `You're receiving this because someone invited ${input.to} to an organization.`,
    },
    brand,
  );
}
