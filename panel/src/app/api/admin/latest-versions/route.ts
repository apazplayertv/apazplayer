import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const res = await fetch("https://apazplayer.com/api/latest", {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return NextResponse.json({ versions: {} });
    }
    const data = (await res.json()) as {
      ps5?: { version?: string };
      windows?: { version?: string };
      android?: { version?: string };
      mac?: { version?: string };
    };
    return NextResponse.json({
      versions: {
        ps5: data.ps5?.version || "",
        windows: data.windows?.version || "",
        android: data.android?.version || "",
        android_tv: data.android?.version || "",
        macos: data.mac?.version || "",
      },
    });
  } catch {
    return NextResponse.json({ versions: {} });
  }
}
