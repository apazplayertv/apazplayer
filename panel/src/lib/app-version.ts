export type LatestVersionsMap = Partial<
  Record<"ps5" | "windows" | "android" | "android_tv" | "macos", string>
>;

export function normalizeAppVersion(raw: string | null | undefined): string {
  return String(raw || "")
    .trim()
    .replace(/^v+/i, "");
}

export function formatAppVersionLabel(raw: string | null | undefined): string {
  const clean = normalizeAppVersion(raw);
  return clean ? `v${clean}` : "";
}

/**
 * Compares two numeric dot-separated version strings (e.g. "1.0.32" vs "1.0.38").
 * Returns -1 if a < b, 0 if equal, 1 if a > b, or null if either is empty/invalid.
 */
export function compareAppVersions(
  aRaw: string | null | undefined,
  bRaw: string | null | undefined
): -1 | 0 | 1 | null {
  const a = normalizeAppVersion(aRaw);
  const b = normalizeAppVersion(bRaw);
  if (!a || !b) return null;

  const parse = (v: string) =>
    v
      .split("-")[0]
      .split(".")
      .map((part) => Number.parseInt(part, 10));

  const pa = parse(a);
  const pb = parse(b);
  if (pa.some((n) => !Number.isFinite(n)) || pb.some((n) => !Number.isFinite(n))) {
    return null;
  }

  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na < nb) return -1;
    if (na > nb) return 1;
  }
  return 0;
}

export async function fetchLatestAppVersions(): Promise<LatestVersionsMap> {
  try {
    const res = await fetch("https://apazplayer.com/api/latest", {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      ps5?: { version?: string };
      windows?: { version?: string };
      android?: { version?: string };
      mac?: { version?: string };
    };
    return {
      ps5: normalizeAppVersion(data.ps5?.version) || undefined,
      windows: normalizeAppVersion(data.windows?.version) || undefined,
      android: normalizeAppVersion(data.android?.version) || undefined,
      android_tv: normalizeAppVersion(data.android?.version) || undefined,
      macos: normalizeAppVersion(data.mac?.version) || undefined,
    };
  } catch {
    return {};
  }
}

export function resolveDeviceVersionStatus(
  platform: string | null | undefined,
  appVersion: string | null | undefined,
  latestMap: LatestVersionsMap
): { latest_version: string | null; update_available: boolean } {
  const key = String(platform || "")
    .trim()
    .toLowerCase() as keyof LatestVersionsMap;
  const latest = latestMap[key] || null;
  const cmp = latest ? compareAppVersions(appVersion, latest) : null;
  return {
    latest_version: latest,
    update_available: cmp === -1,
  };
}
