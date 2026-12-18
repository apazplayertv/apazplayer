import { NextResponse } from "next/server";
import { getEd25519PublicKeyPem } from "@/lib/crypto";

export async function GET() {
  return NextResponse.json({
    alg: "Ed25519",
    public_key_pem: getEd25519PublicKeyPem(),
  });
}
