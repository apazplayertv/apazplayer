/**
 * Pure helper (Edge + Node compatible) to extract the Supabase access token JWT
 * from request cookies written by `@supabase/ssr`.
 *
 * Passing this JWT directly to `supabase.auth.mfa.getAuthenticatorAssuranceLevel(jwt)`
 * avoids `@supabase/auth-js` calling `this.getSession()` internally (which logs a
 * noisy server-side security warning even after `supabase.auth.getUser()` has already
 * validated the user against Supabase Auth).
 */

const BASE64_PREFIX = "base64-";

function decodeBase64UrlToUtf8(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function getExpectedCookieBaseName(supabaseUrl?: string): string | null {
  const url = supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return null;
  try {
    const ref = new URL(url).hostname.split(".")[0];
    if (!ref) return null;
    return `sb-${ref}-auth-token`;
  } catch {
    return null;
  }
}

export function readSupabaseAccessTokenFromCookies(
  allCookies: ReadonlyArray<{ name: string; value: string }>,
  supabaseUrl?: string
): string | null {
  if (!allCookies || allCookies.length === 0) return null;

  const expectedBase = getExpectedCookieBaseName(supabaseUrl);
  let baseName: string | null = null;

  if (expectedBase) {
    const hasExactOrChunk = allCookies.some(
      (c) => c.name === expectedBase || c.name.startsWith(`${expectedBase}.`)
    );
    if (hasExactOrChunk) baseName = expectedBase;
  }

  if (!baseName) {
    for (const c of allCookies) {
      const m = c.name.match(/^(sb-[a-z0-9-]+-auth-token)(?:\.\d+)?$/i);
      if (m) {
        baseName = m[1];
        break;
      }
    }
  }

  if (!baseName) return null;

  let rawValue: string | null = null;
  const exact = allCookies.find((c) => c.name === baseName);
  if (exact) {
    rawValue = exact.value;
  } else {
    const chunks = allCookies
      .map((c) => {
        const prefix = `${baseName}.`;
        if (!c.name.startsWith(prefix)) return null;
        const idxStr = c.name.slice(prefix.length);
        if (!/^\d+$/.test(idxStr)) return null;
        return { index: Number.parseInt(idxStr, 10), value: c.value };
      })
      .filter((x): x is { index: number; value: string } => x !== null)
      .sort((a, b) => a.index - b.index);

    if (chunks.length > 0) {
      rawValue = chunks.map((c) => c.value).join("");
    }
  }

  if (!rawValue) return null;

  try {
    const decoded = rawValue.startsWith(BASE64_PREFIX)
      ? decodeBase64UrlToUtf8(rawValue.slice(BASE64_PREFIX.length))
      : decodeURIComponent(rawValue);
    const parsed = JSON.parse(decoded) as { access_token?: unknown };
    return typeof parsed?.access_token === "string" && parsed.access_token.length > 0
      ? parsed.access_token
      : null;
  } catch {
    return null;
  }
}
