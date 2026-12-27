import { NextResponse } from "next/server";

export const runtime = "nodejs";

const DEFAULT_TRAKT_CLIENT_ID = "skwexBu82ktuk0fDM2G0H1CwRaSo2JKln9Zf4Mm_uLY";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "public, max-age=3600, s-maxage=3600",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function GET() {
  const enabledEnv = process.env.TRAKT_ENABLED;
  const enabled = enabledEnv ? enabledEnv.toLowerCase() !== "false" && enabledEnv !== "0" : true;
  const clientId = (process.env.TRAKT_CLIENT_ID ?? DEFAULT_TRAKT_CLIENT_ID).trim();

  return NextResponse.json(
    {
      enabled: enabled && clientId.length > 0,
      client_id: enabled ? clientId : "",
      api_base: "https://api.trakt.tv",
      activate_url: "https://trakt.tv/activate",
      app_name: "ApazPlayer",
    },
    { status: 200, headers: CORS_HEADERS }
  );
}
