import {
  decryptSecret,
  deriveTwoFactorKey,
  encryptSecret,
} from "./two-factor.crypto";

describe("two-factor.crypto", () => {
  it("encrypts and decrypts a TOTP secret", () => {
    const key = deriveTwoFactorKey("test-encryption-material");
    const plaintext = "JBSWY3DPEHPK3PXP";

    const encrypted = encryptSecret(plaintext, key);
    expect(encrypted).not.toContain(plaintext);
    expect(decryptSecret(encrypted, key)).toBe(plaintext);
  });

  it("produces different ciphertext for the same plaintext", () => {
    const key = deriveTwoFactorKey("test-encryption-material");
    const a = encryptSecret("SECRET", key);
    const b = encryptSecret("SECRET", key);
    expect(a).not.toBe(b);
  });
});
