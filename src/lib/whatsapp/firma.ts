import { createHmac, timingSafeEqual } from "node:crypto";

/** Verifica la firma `X-Hub-Signature-256` que Meta calcula sobre el cuerpo exacto de la petición. */
export function firmaValida(cuerpo: string, encabezado: string | null, secreto: string): boolean {
  if (!encabezado?.startsWith("sha256=")) return false;
  const esperado = createHmac("sha256", secreto).update(cuerpo, "utf8").digest();
  const recibido = Buffer.from(encabezado.slice(7), "hex");
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}
