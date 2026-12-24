/**
 * Verifies a Cloudflare Turnstile token server-side.
 * Free tier protects login/unlock forms against automated bots with zero user cost.
 */
export async function verifyTurnstileToken(
  token: string,
  ip: string
): Promise<{ ok: boolean; error?: string }> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      return { ok: true };
    }
    return { ok: false, error: "Vérification anti-robot non configurée sur le serveur." };
  }

  const trimmed = String(token || "").trim();
  if (!trimmed) {
    return { ok: false, error: "Veuillez valider la vérification anti-robot." };
  }

  try {
    const formData = new URLSearchParams();
    formData.set("secret", secret);
    formData.set("response", trimmed);
    if (ip && ip !== "unknown") {
      formData.set("remoteip", ip);
    }

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      "error-codes"?: string[];
    };
    if (!res.ok || !data.success) {
      console.warn("[turnstile] Verification failed:", data["error-codes"] || res.status);
      return { ok: false, error: "Vérification anti-robot expirée ou invalide. Réessayez." };
    }
    return { ok: true };
  } catch (err) {
    console.error("[turnstile] Fetch error:", err);
    return { ok: false, error: "Impossible de vérifier le contrôle anti-robot. Réessayez." };
  }
}
