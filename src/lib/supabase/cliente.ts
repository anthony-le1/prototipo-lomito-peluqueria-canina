import { createBrowserClient } from "@supabase/ssr";
import { entornoSupabase } from "./entorno";

/** Cliente para componentes de cliente. Usa la sesión del usuario; RLS decide qué ve. */
export function crearClienteNavegador() {
  const { url, clavePublicable } = entornoSupabase();
  return createBrowserClient(url, clavePublicable);
}
