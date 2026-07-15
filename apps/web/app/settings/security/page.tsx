"use client";

import type {
  TwoFactorEnableResponse,
  TwoFactorSetupResponse,
  UserProfile,
} from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

type SetupState = TwoFactorSetupResponse | null;

export default function SecuritySettingsPage() {
  const router = useRouter();
  const { user, accessToken, loading, setSession, logout } = useAuth();
  const [setup, setSetup] = useState<SetupState>(null);
  const [code, setCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [regenCode, setRegenCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user || !accessToken) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16">
        <p className="text-sm text-ink-muted">Loading…</p>
      </main>
    );
  }

  async function refreshProfile(profile: UserProfile) {
    setSession({ accessToken: accessToken!, user: profile });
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
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 ink-bg moss-glow" />

      <div className="relative mx-auto max-w-lg px-6 py-16">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="text-sm font-semibold uppercase tracking-[0.2em] text-accent"
          >
            WeGrowHQ
          </Link>
          <Button variant="ghost" onClick={() => void logout()}>
            Sign out
          </Button>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-8 shadow-sm backdrop-blur">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Security
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Protect your account with an authenticator app (TOTP).
          </p>

          <div className="mt-6 rounded-xl border border-[var(--border)] bg-bg-muted/60 p-4">
            <p className="text-sm font-medium text-ink">
              Two-factor authentication:{" "}
              <span className="text-accent">
                {user.twoFactorEnabled ? "Enabled" : "Off"}
              </span>
            </p>
          </div>

          {message ? (
            <p className="mt-4 text-sm text-accent">{message}</p>
          ) : null}
          {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

          {recoveryCodes ? (
            <div className="mt-6">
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
            <div className="mt-6 space-y-4">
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
            <div className="mt-6 space-y-6">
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
        </div>
      </div>
    </main>
  );
}
