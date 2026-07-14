import { createEmailProvider } from "./create-email-provider";

describe("createEmailProvider", () => {
  it("creates a console provider", () => {
    const provider = createEmailProvider("console");
    expect(provider).toBeDefined();
  });

  it("creates a no-op provider", async () => {
    const provider = createEmailProvider("none");
    await expect(
      provider.send({
        to: "user@example.com",
        subject: "Test",
        html: "<p>Test</p>",
        text: "Test",
      }),
    ).resolves.toBeUndefined();
  });

  it("requires an API key for resend", () => {
    expect(() => createEmailProvider("resend", {})).toThrow(
      "RESEND_API_KEY is required",
    );
  });
});
