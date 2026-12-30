import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { testXtreamCredentials } from "@/lib/playlist-test";

export const runtime = "nodejs";

const TestSchema = z.object({
  server: z.string().trim().min(4).max(1024),
  username: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(255),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof TestSchema>;
  try {
    body = TestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres Xtream invalides." }, { status: 400 });
  }

  const result = await testXtreamCredentials({
    server: body.server,
    username: body.username,
    password: body.password,
    userAgent: "ApazPlayer/PanelTest",
  });

  return NextResponse.json(result, {
    status: result.kind === "invalid_input" ? 400 : 200,
    headers: { "Cache-Control": "no-store, private" },
  });
}
