"use client";

import type {
  TwoFactorEnableResponse,
  TwoFactorSetupResponse,
  UserProfile,
} from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import { useState } from "react";
import { SettingsShell } from "@/components/settings-shell";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";

type SetupState = TwoFactorSetupResponse | null;

export default function SecuritySettingsPage() {
  const { user, accessToken, setSession } = useRequireAuth();
  const [setup, setSetup] = useState<SetupState>(null);
  const [code, setCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [regenCode, setRegenCode] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user || !accessToken) {
    return null;
  }

  const hasPassword = user.hasPassword;

  async function refreshProfile(profile: UserProfile) {
    setSession({ accessToken: accessToken!, user: profile });
  }

  async function handleChangePassword(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const profile = await apiRequest<UserProfile>("/auth/me/change-password", {
        method: "POST",
        accessToken,
        body: {
          ...(hasPassword ? { currentPassword } : {}),
          newPassword,
        },
      });
      await refreshProfile(profile);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage(
        hasPassword
          ? "Password updated. Other devices have been signed out."
          : "Password added. You can now sign in with email and password.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setBusy(false);
    }
  }

  async function startSetup() {
    setBusy(true);
    setError(null);
    setMessage(null);
    setRecoveryCodes(null);

    try {
      const result = await apiRequest<TwoFactorSetupResponse>("/auth/2fa/setup", {
        method: "POST",
        accessToken,
      });
      setSetup(result);
      setCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start 2FA setup");
    } finally {
      setBusy(false);
    }
  }

  async function enableTwoFactor(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const result = await apiRequest<
        TwoFactorEnableResponse & { user: UserProfile }
      >("/auth/2fa/enable", {
        method: "POST",
        accessToken,
        body: { code },
      });
      await refreshProfile(result.user);
      setRecoveryCodes(result.recoveryCodes);
      setSetup(null);
      setCode("");
      setMessage("Two-factor authentication is now enabled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enable 2FA");
    } finally {
      setBusy(false);
    }
  }

  async function disableTwoFactor(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const profile = await apiRequest<UserProfile>("/auth/2fa/disable", {
        method: "POST",
        accessToken,
        body: { code: disableCode },
      });
      await refreshProfile(profile);
      setDisableCode("");
      setRegenCode("");
      setRecoveryCodes(null);
      setSetup(null);
      setMessage("Two-factor authentication has been disabled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disable 2FA");
    } finally {
      setBusy(false);
    }
  }

  async function regenerateCodes(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const result = await apiRequest<{ recoveryCodes: string[] }>(
        "/auth/2fa/recovery-codes",
        {
          method: "POST",
          accessToken,
          body: { code: regenCode },
        },
      );
      setRecoveryCodes(result.recoveryCodes);
      setRegenCode("");
      setMessage("New recovery codes generated. Store them securely.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not regenerate codes",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsShell
      title="Security"
      description="Manage your password and two-factor authentication."
    >
      {message ? <p className="mb-4 text-sm text-accent">{message}</p> : null}
      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      <section className="space-y-4 border-b border-[var(--border)] pb-8">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            {hasPassword ? "Change password" : "Set a password"}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            {hasPassword
              ? "Other signed-in devices will be logged out after a successful change."
              : "Add a password so you can also sign in with email (this account currently uses Google only)."}
          </p>
        </div>

        <form className="flex flex-col gap-3" onSubmit={handleChangePassword}>
          {hasPassword ? (
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          ) : null}
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
          <Button type="submit" disabled={busy} className="w-full sm:w-auto">
            {busy
              ? "Saving…"
              : hasPassword
                ? "Update password"
                : "Set password"}
          </Button>
        </form>
      </section>

      <section className="mt-8 space-y-4">
        <div className="rounded-xl border border-[var(--border)] bg-bg-muted/60 p-4">
          <p className="text-sm font-medium text-ink">
            Two-factor authentication:{" "}
            <span className="text-accent">
              {user.twoFactorEnabled ? "Enabled" : "Off"}
            </span>
          </p>
        </div>

        {recoveryCodes ? (
          <div>
            <p className="text-sm font-semibold text-ink">
              Save these recovery codes
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Each code can be used once if you lose access to your
              authenticator. They won&apos;t be shown again.
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm text-ink">
              {recoveryCodes.map((item) => (
                <li
                  key={item}
                  className="rounded-lg border border-[var(--border)] bg-white px-3 py-2"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {!user.twoFactorEnabled ? (
          <div className="space-y-4">
            {!setup ? (
              <Button
                type="button"
                disabled={busy}
                className="w-full"
                onClick={() => void startSetup()}
              >
                {busy ? "Preparing…" : "Set up authenticator"}
              </Button>
            ) : (
              <>
                <div className="flex flex-col items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={setup.qrCodeDataUrl}
                    alt="Authenticator QR code"
                    className="rounded-lg border border-[var(--border)]"
                  />
                  <p className="break-all text-center font-mono text-xs text-ink-muted">
                    {setup.secret}
                  </p>
                </div>
                <form className="flex flex-col gap-3" onSubmit={enableTwoFactor}>
                  <Input
                    label="Enter code from app"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    required
                  />
                  <Button type="submit" disabled={busy} className="w-full">
                    {busy ? "Enabling…" : "Enable 2FA"}
                  </Button>
                </form>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <form className="flex flex-col gap-3" onSubmit={disableTwoFactor}>
              <Input
                label="Authenticator or recovery code"
                value={disableCode}
                onChange={(event) => setDisableCode(event.target.value)}
                required
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={busy}
                className="w-full"
              >
                {busy ? "Updating…" : "Disable 2FA"}
              </Button>
            </form>

            <form className="flex flex-col gap-3" onSubmit={regenerateCodes}>
              <Input
                label="Authenticator code to regenerate recovery codes"
                value={regenCode}
                onChange={(event) => setRegenCode(event.target.value)}
                required
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={busy}
                className="w-full"
              >
                Regenerate recovery codes
              </Button>
            </form>
          </div>
        )}
      </section>
    </SettingsShell>
  );
}
