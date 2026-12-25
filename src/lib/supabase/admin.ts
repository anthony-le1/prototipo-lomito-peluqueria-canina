import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con la clave de servicio. Se salta RLS: úsalo solo en el servidor, para lo
 * que el usuario no puede hacer por sí mismo (invitar cuentas, bloqueo de acceso),
 * y siempre después de verificar el rol de quien lo pide.
 */
export function crearClienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY en el servidor.");
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}
