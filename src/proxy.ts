import { NextResponse, type NextRequest } from "next/server";
import { construirCsp, generarNonce } from "@/lib/seguridad/csp";

/**
 * Primera de las tres capas de acceso (proxy, verificación en el servidor y RLS).
 * En la S0 solo pone el CSP con nonce; la sesión de Supabase y la redirección
 * al login se agregan en la S1. El proxy no es la autorización: es una comprobación
 * rápida, y cada página y cada función vuelven a verificar el permiso.
 */
export function proxy(request: NextRequest) {
  const nonce = generarNonce();
  const csp = construirCsp({
    nonce,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    desarrollo: process.env.NODE_ENV === "development",
  });

  const cabeceras = new Headers(request.headers);
  cabeceras.set("x-nonce", nonce);
  cabeceras.set("Content-Security-Policy", csp);

  const respuesta = NextResponse.next({ request: { headers: cabeceras } });
  respuesta.headers.set("Content-Security-Policy", csp);
  return respuesta;
}

export const config = {
  matcher: [
    {
      // Sin archivos estáticos ni precargas de next/link
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
