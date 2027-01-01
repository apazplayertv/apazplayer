export function parseSemver(raw: string | null | undefined): [number, number, number] | null {
  const m = String(raw || "")
    .trim()
    .replace(/^v/i, "")
    .match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function isVersionBelow(current: string | null | undefined, threshold: string): boolean {
  const a = parseSemver(current);
  const b = parseSemver(threshold);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] < b[i]) return true;
    if (a[i] > b[i]) return false;
  }
  return false;
}
