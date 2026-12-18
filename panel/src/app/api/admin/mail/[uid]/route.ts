import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { deleteMessageByUid, fetchMessageByUid } from "@/lib/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ uid: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { uid } = await context.params;
  const uidNum = Number.parseInt(uid, 10);
  if (!Number.isFinite(uidNum) || uidNum <= 0) {
    return NextResponse.json({ error: "UID invalide." }, { status: 400 });
  }

  try {
    const message = await fetchMessageByUid(uidNum);
    return NextResponse.json({ message });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Impossible de lire cet e-mail." },
      { status: 502 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ uid: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { uid } = await context.params;
  const uidNum = Number.parseInt(uid, 10);
  if (!Number.isFinite(uidNum) || uidNum <= 0) {
    return NextResponse.json({ error: "UID invalide." }, { status: 400 });
  }

  try {
    await deleteMessageByUid(uidNum);
    return NextResponse.json({ ok: true, deletedUid: uidNum });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Impossible de supprimer cet e-mail." },
      { status: 502 }
    );
  }
}
