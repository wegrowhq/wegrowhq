const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEY_PATTERN = /^[A-Z][A-Z0-9]{1,9}$/;

export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function isValidSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= 64 && SLUG_PATTERN.test(slug);
}

/** Derive a Jira-style project key from a name (e.g. "Acme App" → "AA"). */
export function keyify(input: string): string {
  const words = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "PRJ";
  }

  if (words.length === 1) {
    const word = words[0] ?? "PRJ";
    return word.replace(/[^A-Z0-9]/g, "").slice(0, 10) || "PRJ";
  }

  const initials = words
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 10);

  return initials.length >= 2 ? initials : (words[0] ?? "PRJ").slice(0, 10);
}

export function isValidKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}
