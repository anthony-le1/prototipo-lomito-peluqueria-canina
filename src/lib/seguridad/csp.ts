/**
 * Política de seguridad de contenido (CSP) con nonce.
 * Es una función pura para poder probarla sin levantar Next.js.
 */
export type OpcionesCsp = {
  nonce: string;
  /** URL pública de Supabase (http://127.0.0.1:54321 en local). */
  supabaseUrl?: string;
  /** En desarrollo React necesita `unsafe-eval` para reconstruir errores; en producción no. */
  desarrollo?: boolean;
};

export function generarNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function construirCsp({ nonce, supabaseUrl, desarrollo = false }: OpcionesCsp): string {
  const conexiones = ["'self'"];
  if (supabaseUrl) {
    const url = new URL(supabaseUrl);
    conexiones.push(url.origin);
    // Realtime (S4) usa WebSocket en el mismo origen
    conexiones.push(`${url.protocol === "https:" ? "wss:" : "ws:"}//${url.host}`);
  }

  const directivas = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'${desarrollo ? " 'unsafe-inline'" : ""}`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src ${conexiones.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (!desarrollo) directivas.push("upgrade-insecure-requests");

  return directivas.join("; ");
}
