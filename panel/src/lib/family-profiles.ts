export interface FamilyProfile {
  id: string;
  name: string;
  color: string;
  avatar_url: string | null;
  kids: boolean;
}

export interface ProfileLibrarySlice {
  my_list: Array<Record<string, unknown>>;
  live_favorites: Array<string | Record<string, unknown>>;
  watch_history: Array<Record<string, unknown>>;
  resume_positions: Record<string, { position: number; duration?: number; updated_at: number }>;
  series_progress: Record<string, { data: unknown; updated_at: number }>;
  version: number;
  updated_at: string | null;
}

export interface ProfilesStateJson {
  profiles?: FamilyProfile[];
  states?: Record<string, Partial<ProfileLibrarySlice>>;
}

export const MAX_FAMILY_PROFILES = 5;

export const PROFILE_COLORS = [
  "#ffb86c",
  "#40d9ff",
  "#b18cff",
  "#6ee7a8",
  "#ff7b9c",
] as const;

export const DEFAULT_FAMILY_PROFILES: FamilyProfile[] = [
  { id: "principal", name: "Principal", color: "#ffb86c", avatar_url: null, kids: false },
  { id: "famille", name: "Famille", color: "#40d9ff", avatar_url: null, kids: false },
  { id: "invite", name: "Invité", color: "#b18cff", avatar_url: null, kids: false },
  { id: "enfants", name: "Enfants", color: "#6ee7a8", avatar_url: null, kids: true },
];

export function sanitizeProfileId(raw: unknown): string {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 32);
  return cleaned;
}

export function isPrincipalProfile(profileId: string | null | undefined): boolean {
  const id = sanitizeProfileId(profileId);
  return !id || id === "principal";
}

export function normalizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed.slice(0, 500);
  }
  return null;
}

export function normalizeProfileList(raw: unknown): FamilyProfile[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_FAMILY_PROFILES.map((p) => ({ ...p }));
  }

  const seen = new Set<string>();
  const out: FamilyProfile[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = sanitizeProfileId(rec.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const fallback = DEFAULT_FAMILY_PROFILES.find((d) => d.id === id);
    const name = String(rec.name || fallback?.name || id).trim().slice(0, 24) || id;
    const rawColor = String(rec.color || fallback?.color || PROFILE_COLORS[out.length % PROFILE_COLORS.length]);
    const color = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : PROFILE_COLORS[out.length % PROFILE_COLORS.length];
    const avatar_url = normalizeAvatarUrl(rec.avatar_url);
    const kids = id === "principal" ? false : Boolean(rec.kids ?? fallback?.kids ?? false);

    out.push({ id, name, color, avatar_url, kids });
    if (out.length >= MAX_FAMILY_PROFILES) break;
  }

  // Guarantee Principal always exists first
  if (!seen.has("principal")) {
    out.unshift({ ...DEFAULT_FAMILY_PROFILES[0] });
    if (out.length > MAX_FAMILY_PROFILES) out.pop();
  }

  return out;
}

export function parseProfilesState(raw: unknown): {
  profiles: FamilyProfile[];
  states: Record<string, Partial<ProfileLibrarySlice>>;
} {
  const obj = raw && typeof raw === "object" ? (raw as ProfilesStateJson) : {};
  const profiles = normalizeProfileList(obj.profiles);
  const states: Record<string, Partial<ProfileLibrarySlice>> =
    obj.states && typeof obj.states === "object" && !Array.isArray(obj.states)
      ? { ...obj.states }
      : {};
  return { profiles, states };
}

export function emptySlice(): ProfileLibrarySlice {
  return {
    my_list: [],
    live_favorites: [],
    watch_history: [],
    resume_positions: {},
    series_progress: {},
    version: 0,
    updated_at: null,
  };
}

export function readProfileSlice(
  rawState: unknown,
  profileId: string
): ProfileLibrarySlice {
  const { states } = parseProfilesState(rawState);
  const s = states[profileId];
  if (!s || typeof s !== "object") return emptySlice();
  return {
    my_list: Array.isArray(s.my_list) ? s.my_list : [],
    live_favorites: Array.isArray(s.live_favorites) ? s.live_favorites : [],
    watch_history: Array.isArray(s.watch_history) ? s.watch_history : [],
    resume_positions: s.resume_positions && typeof s.resume_positions === "object" ? s.resume_positions : {},
    series_progress: s.series_progress && typeof s.series_progress === "object" ? s.series_progress : {},
    version: Number(s.version || 0),
    updated_at: typeof s.updated_at === "string" ? s.updated_at : null,
  };
}
