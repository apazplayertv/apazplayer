import { NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET() {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>ApazPlayer — Trakt Connected</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#070614;color:#edf2ff;font:16px/1.6 system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
    .card{max-width:460px;padding:32px;border-radius:20px;border:1px solid rgba(142,218,255,.22);background:rgba(255,255,255,.04)}
    h1{margin:0 0 12px;font-size:24px}
    p{margin:0 0 16px;opacity:.85}
    .notice{font-size:13px;opacity:.65;margin-top:20px}
    a{color:#8edaff}
  </style>
</head>
<body>
  <div class="card">
    <h1>ApazPlayer &amp; Trakt</h1>
    <p>You can return to your ApazPlayer app. For TV/console devices, use the activation code shown on screen at <a href="https://trakt.tv/activate">trakt.tv/activate</a>.</p>
    <p class="notice">ApazPlayer uses Trakt but is not endorsed or certified by Trakt.</p>
  </div>
</body>
</html>`;
  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
