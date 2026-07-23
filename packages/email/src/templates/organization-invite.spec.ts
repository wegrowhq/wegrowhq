import { buildOrganizationInviteEmail } from "./organization-invite";

describe("buildOrganizationInviteEmail", () => {
  it("renders branded HTML and text with a CTA", () => {
    const email = buildOrganizationInviteEmail({
      to: "dev@wegrowhq.com",
      organizationName: "Acme",
      inviterName: "Alex",
      role: "Developer",
      inviteUrl: "http://localhost:3000/invites/accept?token=abc",
      brand: {
        appName: "WeGrowHQ",
        appUrl: "http://localhost:3000",
      },
    });

    expect(email.subject).toBe("Join Acme on WeGrowHQ");
    expect(email.html).toContain("You&#39;re invited");
    expect(email.html).toContain("Acme");
    expect(email.html).toContain(
      "http://localhost:3000/invites/accept?token=abc",
    );
    expect(email.text).toContain(
      "http://localhost:3000/invites/accept?token=abc",
    );
  });

  it("escapes unsafe organization names in HTML output", () => {
    const email = buildOrganizationInviteEmail({
      to: "dev@wegrowhq.com",
      organizationName: "<Evil>",
      inviterName: "Alex",
      role: "Developer",
      inviteUrl: "http://localhost:3000/invites/accept?token=abc",
    });

    expect(email.html).toContain("&lt;Evil&gt;");
    expect(email.html).not.toContain("<Evil>");
  });
});
