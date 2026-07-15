"use client";

import type { NotificationPreferences, UserProfile } from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import { useState } from "react";
import { SettingsShell } from "@/components/settings-shell";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";

const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;

const NOTIFICATION_OPTIONS: {
  key: keyof NotificationPreferences;
  label: string;
  description: string;
}[] = [
  {
    key: "emailDigest",
    label: "Email digest",
    description: "Periodic summary of activity in your workspaces.",
  },
  {
    key: "issueAssigned",
    label: "Issue assigned",
    description: "When someone assigns an issue to you.",
  },
  {
    key: "mentions",
    label: "Mentions",
    description: "When you are @mentioned in comments or descriptions.",
  },
];

export default function ProfileSettingsPage() {
  const { user, accessToken } = useRequireAuth();

  if (!user || !accessToken) {
    return null;
  }

  return (
    <SettingsShell
      title="Profile"
      description="Manage how you appear in WeGrowHQ and how we notify you."
    >
      <ProfileForm key={user.id} user={user} accessToken={accessToken} />
    </SettingsShell>
  );
}

function ProfileForm({
  user,
  accessToken,
}: {
  user: UserProfile;
  accessToken: string;
}) {
  const { setSession } = useRequireAuth();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [timezone, setTimezone] = useState(user.timezone);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? "");
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    user.notificationPreferences ?? {},
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const profile = await apiRequest<UserProfile>("/auth/me", {
        method: "PATCH",
        accessToken,
        body: {
          displayName: displayName.trim(),
          timezone,
          avatarUrl: avatarUrl.trim() ? avatarUrl.trim() : null,
          notificationPreferences: preferences,
        },
      });
      setSession({ accessToken, user: profile });
      setMessage("Profile updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  }

  function togglePreference(key: keyof NotificationPreferences) {
    setPreferences((current) => ({
      ...current,
      [key]: !current[key],
    }));
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
      <div className="rounded-xl border border-[var(--border)] bg-bg-muted/50 p-4">
        <p className="text-sm font-medium text-ink">{user.email}</p>
        <p className="mt-1 text-xs text-ink-muted">
          Email {user.emailVerified ? "verified" : "not verified yet"}
        </p>
      </div>

      <Input
        label="Display name"
        autoComplete="name"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        required
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="timezone" className="text-sm font-medium text-ink">
          Timezone
        </label>
        <select
          id="timezone"
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
          className="rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20"
        >
          {TIMEZONES.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>
      </div>

      <Input
        label="Avatar URL"
        type="url"
        placeholder="https://example.com/avatar.png"
        value={avatarUrl}
        onChange={(event) => setAvatarUrl(event.target.value)}
      />

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-ink">
          Notification preferences
        </legend>
        {NOTIFICATION_OPTIONS.map((option) => (
          <label
            key={option.key}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-white px-4 py-3"
          >
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 rounded border-[var(--border)] text-accent focus:ring-accent/30"
              checked={Boolean(preferences[option.key])}
              onChange={() => togglePreference(option.key)}
            />
            <span>
              <span className="block text-sm font-medium text-ink">
                {option.label}
              </span>
              <span className="mt-0.5 block text-xs text-ink-muted">
                {option.description}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      {message ? <p className="text-sm text-accent">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <Button type="submit" disabled={saving} className="w-full sm:w-auto">
        {saving ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
