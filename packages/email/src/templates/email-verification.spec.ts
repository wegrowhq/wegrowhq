import { buildEmailVerificationEmail } from "./email-verification";

describe("buildEmailVerificationEmail", () => {
  it("renders branded HTML and text with a verify CTA", () => {
    const email = buildEmailVerificationEmail({
      to: "dev@wegrowhq.com",
      displayName: "Dev",
      verifyUrl: "http://localhost:3000/verify-email?token=abc",
      brand: {
        appName: "WeGrowHQ",
        appUrl: "http://localhost:3000",
      },
    });

    expect(email.subject).toBe("Verify your WeGrowHQ email");
    expect(email.html).toContain("Verify your email");
    expect(email.html).toContain("#1868db");
    expect(email.html).toContain(
      "http://localhost:3000/verify-email?token=abc",
    );
    expect(email.text).toContain(
      "http://localhost:3000/verify-email?token=abc",
    );
  });

  it("escapes unsafe display names", () => {
    const email = buildEmailVerificationEmail({
      to: "dev@wegrowhq.com",
      displayName: "<Evil>",
      verifyUrl: "http://localhost:3000/verify-email?token=abc",
    });

    expect(email.html).toContain("&lt;Evil&gt;");
    expect(email.html).not.toContain("<Evil>");
  });
});
