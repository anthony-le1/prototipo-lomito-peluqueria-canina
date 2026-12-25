import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";

/** Hash del correo para el bloqueo de acceso. Así la tabla nunca guarda el correo. */
export function hashAcceso(correo: string): string {
  const pepper = process.env.ACCESO_PEPPER;
  if (!pepper) throw new Error("Falta ACCESO_PEPPER en el servidor.");
  return createHash("sha256").update(`${pepper}:${correo.trim().toLowerCase()}`).digest("hex");
}

/** Primera IP válida de x-forwarded-for, o null. */
export function ipDe(forwardedFor: string | null): string | null {
  const primera = forwardedFor?.split(",")[0]?.trim();
  return primera && isIP(primera) ? primera : null;
}
