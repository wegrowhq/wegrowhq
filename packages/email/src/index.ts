export { emailTheme } from "./theme";
export { escapeHtml } from "./utils/escape";
export { renderEmailLayout } from "./layout/render-layout";
export type {
  EmailBrand,
  EmailCta,
  EmailLayoutContent,
  RenderedEmail,
} from "./layout/types";
export { defaultEmailBrand } from "./layout/types";
export { buildPasswordResetEmail } from "./templates/password-reset";
export type { PasswordResetTemplateInput } from "./templates/password-reset";
export { buildEmailVerificationEmail } from "./templates/email-verification";
export type { EmailVerificationTemplateInput } from "./templates/email-verification";
export { buildNotificationEmail } from "./templates/notification";
export type { NotificationEmailInput } from "./templates/notification";
export { buildOrganizationInviteEmail } from "./templates/organization-invite";
export type { OrganizationInviteTemplateInput } from "./templates/organization-invite";
