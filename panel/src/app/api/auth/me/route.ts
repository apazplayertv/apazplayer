import { NextResponse } from "next/server";
import { getAuthenticatedProfile, getSessionMfaStatus } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const mfa = await getSessionMfaStatus();
  return NextResponse.json({ authenticated: true, profile, mfa });
}

export async function DELETE() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
