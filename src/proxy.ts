import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { construirCsp, generarNonce } from "@/lib/seguridad/csp";

/**
 * Primera de las tres capas de acceso (proxy, verificación en el servidor y RLS).
 * Pone el CSP con nonce, refresca la sesión de Supabase y manda al login a quien
 * entre al panel sin sesión. No es la autorización: cada página vuelve a verificar
 * (src/lib/sesion.ts) y la base la aplica con RLS.
 */
export async function proxy(request: NextRequest) {
  const nonce = generarNonce();
  const csp = construirCsp({
    nonce,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    desarrollo: process.env.NODE_ENV === "development",
  });

  const cabeceras = new Headers(request.headers);
  cabeceras.set("x-nonce", nonce);
  cabeceras.set("Content-Security-Policy", csp);

  let respuesta = NextResponse.next({ request: { headers: cabeceras } });

  const { pathname } = request.nextUrl;
  const usaSesion = pathname.startsWith("/panel") || pathname.startsWith("/acceso");

  if (usaSesion) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (lista) => {
            lista.forEach(({ name, value }) => request.cookies.set(name, value));
            cabeceras.set("cookie", request.cookies.toString());
            respuesta = NextResponse.next({ request: { headers: cabeceras } });
            lista.forEach(({ name, value, options }) =>
              respuesta.cookies.set(name, value, options),
            );
          },
        },
      },
    );
    const { data } = await supabase.auth.getClaims();

    if (pathname.startsWith("/panel") && !data?.claims) {
      const destino = NextResponse.redirect(new URL("/acceso", request.url));
      destino.headers.set("Content-Security-Policy", csp);
      return destino;
    }
  }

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
