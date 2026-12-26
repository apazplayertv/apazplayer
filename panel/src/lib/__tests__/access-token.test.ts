import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSupabaseAccessTokenFromCookies } from "../supabase/access-token.ts";

function toBase64Url(str: string): string {
  return Buffer.from(str, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

describe("readSupabaseAccessTokenFromCookies", () => {
  const url = "https://mdwxkbnobjsvuzpxniku.supabase.co";

  it("extracts access_token from base64- single cookie", () => {
    const payload = JSON.stringify({ access_token: "jwt.abc.def", refresh_token: "r" });
    const cookies = [
      { name: "sb-mdwxkbnobjsvuzpxniku-auth-token", value: `base64-${toBase64Url(payload)}` },
    ];
    assert.equal(readSupabaseAccessTokenFromCookies(cookies, url), "jwt.abc.def");
  });

  it("reassembles chunked auth cookies in numeric order", () => {
    const payload = JSON.stringify({ access_token: "jwt.chunked.token", extra: "x".repeat(40) });
    const encoded = `base64-${toBase64Url(payload)}`;
    const mid = Math.floor(encoded.length / 2);
    const cookies = [
      { name: "sb-mdwxkbnobjsvuzpxniku-auth-token.1", value: encoded.slice(mid) },
      { name: "sb-mdwxkbnobjsvuzpxniku-auth-token.0", value: encoded.slice(0, mid) },
    ];
    assert.equal(readSupabaseAccessTokenFromCookies(cookies, url), "jwt.chunked.token");
  });

  it("returns null on missing or malformed cookies", () => {
    assert.equal(readSupabaseAccessTokenFromCookies([], url), null);
    assert.equal(
      readSupabaseAccessTokenFromCookies(
        [{ name: "sb-mdwxkbnobjsvuzpxniku-auth-token", value: "not-json" }],
        url
      ),
      null
    );
  });
});
