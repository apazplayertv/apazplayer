import { promises as dns } from "node:dns";

const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org",
  "yopmail.com", "trashmail.com", "sharklasers.com", "getnada.com", "throwawaymail.com",
  "maildrop.cc", "dispostable.com", "fakeinbox.com", "mailnesia.com", "mintemail.com",
]);

export type EmailCheck = { ok: true } | { ok: false; reason: "disposable" | "no_mx" };

/** Vérifie que le domaine accepte des e-mails (MX/A) et n'est pas jetable. Tolérant aux pannes DNS. */
export async function checkEmailDomain(email: string): Promise<EmailCheck> {
  const domain = email.split("@")[1]?.trim().toLowerCase();
  if (!domain) return { ok: false, reason: "no_mx" };
  if (DISPOSABLE.has(domain)) return { ok: false, reason: "disposable" };
  try {
    const mx = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000)),
    ]);
    if (mx.length > 0) return { ok: true };
    return { ok: false, reason: "no_mx" };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOTFOUND" || code === "ENODATA") return { ok: false, reason: "no_mx" };
    return { ok: true }; // timeout / panne DNS : ne pas bloquer le client
  }
}
