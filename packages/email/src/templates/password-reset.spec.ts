import { buildPasswordResetEmail } from "./password-reset";
import { escapeHtml } from "../utils/escape";

describe("escapeHtml", () => {
  it("escapes HTML characters", () => {
    expect(escapeHtml(`<script>"'&"</script>`)).toBe(
      "&lt;script&gt;&quot;&#39;&amp;&quot;&lt;/script&gt;",
    );
  });
});

describe("buildPasswordResetEmail", () => {
  it("renders branded HTML and text with a CTA", () => {
    const email = buildPasswordResetEmail({
      to: "dev@wegrowhq.com",
      displayName: "Dev",
      resetUrl: "http://localhost:3000/reset-password?token=abc",
      brand: {
        appName: "WeGrowHQ",
        appUrl: "http://localhost:3000",
      },
    });

    expect(email.subject).toBe("Reset your WeGrowHQ password");
    expect(email.html).toContain("Reset your password");
    expect(email.html).toContain(emailThemeAccent());
    expect(email.html).toContain("http://localhost:3000/reset-password?token=abc");
    expect(email.text).toContain("http://localhost:3000/reset-password?token=abc");
    expect(email.text).toContain("Reset password:");
  });

  it("escapes unsafe display names in HTML output", () => {
    const email = buildPasswordResetEmail({
      to: "dev@wegrowhq.com",
      displayName: "<Evil>",
      resetUrl: "http://localhost:3000/reset-password?token=abc",
    });

    expect(email.html).toContain("&lt;Evil&gt;");
    expect(email.html).not.toContain("<Evil>");
  });
});

function emailThemeAccent() {
  return "#1868db";
}
