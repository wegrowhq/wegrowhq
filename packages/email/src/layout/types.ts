export interface EmailBrand {
  appName: string;
  appUrl: string;
  supportEmail?: string;
}

export interface EmailCta {
  label: string;
  href: string;
}

export interface EmailLayoutContent {
  preheader: string;
  heading: string;
  intro: string;
  paragraphs?: string[];
  cta?: EmailCta;
  linkFallback?: {
    href: string;
    label?: string;
  };
  outro?: string;
  footerNote?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export const defaultEmailBrand: EmailBrand = {
  appName: "WeGrowHQ",
  appUrl: "https://app.wegrowhq.com",
  supportEmail: "support@wegrowhq.com",
};
