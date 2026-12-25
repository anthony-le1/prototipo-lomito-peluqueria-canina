import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { entornoSupabase } from "./entorno";

/**
 * Cliente para Server Components, Server Actions y Route Handlers.
 * Usa la sesión del usuario (cookies), nunca la clave de servicio.
 */
export async function crearClienteServidor() {
  const { url, clavePublicable } = entornoSupabase();
  const almacen = await cookies();

  return createServerClient(url, clavePublicable, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => almacen.set(name, value, options));
        } catch {
          // Desde un Server Component las cookies no se pueden escribir; el proxy
          // refrescará la sesión cuando se agregue en la S1.
        }
      },
    },
  });
}
