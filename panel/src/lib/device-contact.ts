import type { SupabaseClient } from "@supabase/supabase-js";

export interface DeviceContact {
  email: string | null;
  name: string | null;
  phone: string | null;
  updated_at?: string | null;
}

const CONTACT_TAG_RE = /\n?\[MEMBER_CONTACT\]([^\n]*)\[\/MEMBER_CONTACT\]/g;

export function parseContactFromNote(note?: string | null): DeviceContact {
  if (!note) return { email: null, name: null, phone: null };
  const m = /\[MEMBER_CONTACT\]([^\n]*)\[\/MEMBER_CONTACT\]/.exec(note);
  if (!m) return { email: null, name: null, phone: null };
  try {
    const parsed = JSON.parse(m[1]) as Partial<DeviceContact>;
    return {
      email: typeof parsed.email === "string" && parsed.email.trim() ? parsed.email.trim() : null,
      name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name.trim() : null,
      phone: typeof parsed.phone === "string" && parsed.phone.trim() ? parsed.phone.trim() : null,
      updated_at: typeof parsed.updated_at === "string" ? parsed.updated_at : null,
    };
  } catch {
    return { email: null, name: null, phone: null };
  }
}

export function stripContactFromNote(note?: string | null): string {
  if (!note) return "";
  return note.replace(CONTACT_TAG_RE, "").trim();
}

export function extractDeviceContact(row: Record<string, unknown> | null | undefined): DeviceContact {
  if (!row) return { email: null, name: null, phone: null };
  const fromNote = parseContactFromNote(typeof row.note === "string" ? row.note : null);
  const colEmail =
    typeof row.contact_email === "string" && row.contact_email.trim()
      ? row.contact_email.trim()
      : null;
  const colName =
    typeof row.contact_name === "string" && row.contact_name.trim()
      ? row.contact_name.trim()
      : null;
  const colPhone =
    typeof row.contact_phone === "string" && row.contact_phone.trim()
      ? row.contact_phone.trim()
      : null;
  const colUpdated =
    typeof row.contact_updated_at === "string" ? row.contact_updated_at : null;

  return {
    email: colEmail ?? fromNote.email,
    name: colName ?? fromNote.name,
    phone: colPhone ?? fromNote.phone,
    updated_at: colUpdated ?? fromNote.updated_at ?? null,
  };
}

export async function saveDeviceContact(
  admin: SupabaseClient,
  deviceId: string,
  input: { email?: string | null; name?: string | null; phone?: string | null }
): Promise<DeviceContact> {
  const nowIso = new Date().toISOString();
  const clean: DeviceContact = {
    email: input.email?.trim() || null,
    name: input.name?.trim() || null,
    phone: input.phone?.trim() || null,
    updated_at: nowIso,
  };

  // Try native columns first (migration 013)
  const { error: colErr } = await admin
    .from("devices")
    .update({
      contact_email: clean.email,
      contact_name: clean.name,
      contact_phone: clean.phone,
      contact_updated_at: nowIso,
    })
    .eq("id", deviceId);

  if (!colErr) {
    return clean;
  }

  // Graceful fallback if migration 013 hasn't been applied yet: persist inside devices.note
  if (/contact_email|contact_name|contact_phone|schema cache|column/i.test(colErr.message || "")) {
    const { data: existing } = await admin
      .from("devices")
      .select("note")
      .eq("id", deviceId)
      .maybeSingle();
    const baseNote = stripContactFromNote(typeof existing?.note === "string" ? existing.note : "");
    const tag = `[MEMBER_CONTACT]${JSON.stringify(clean)}[/MEMBER_CONTACT]`;
    const mergedNote = baseNote ? `${baseNote}\n${tag}` : tag;
    const { error: noteErr } = await admin
      .from("devices")
      .update({ note: mergedNote })
      .eq("id", deviceId);
    if (noteErr) {
      throw new Error(noteErr.message);
    }
    return clean;
  }

  throw new Error(colErr.message);
}
