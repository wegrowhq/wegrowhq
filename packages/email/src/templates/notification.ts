import type { EmailBrand } from "../layout/types";
import { renderEmailLayout } from "../layout/render-layout";
import type { RenderedEmail } from "../layout/types";
import { defaultEmailBrand } from "../layout/types";

export interface NotificationEmailInput {
  to: string;
  title: string;
  body: string;
  actionLabel?: string;
  actionUrl?: string;
  preheader?: string;
  brand?: EmailBrand;
}

/**
 * Generic notification template for mentions, assignments, digests, etc.
 */
export function buildNotificationEmail(
  input: NotificationEmailInput,
): RenderedEmail {
  const brand = input.brand ?? defaultEmailBrand;

  return renderEmailLayout(
    input.title,
    {
      preheader: input.preheader ?? input.body.slice(0, 120),
      heading: input.title,
      intro: input.body,
      cta:
        input.actionLabel && input.actionUrl
          ? { label: input.actionLabel, href: input.actionUrl }
          : undefined,
      footerNote: `This notification was sent by ${brand.appName}.`,
    },
    brand,
  );
}
