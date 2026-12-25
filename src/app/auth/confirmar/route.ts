import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Destino de los enlaces del correo: invitación y recuperación de contraseña. */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const tipo = request.nextUrl.searchParams.get("type");
  if (!tokenHash || (tipo !== "invite" && tipo !== "recovery")) redirect("/acceso?error=enlace");

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
  redirect(error ? "/acceso?error=enlace" : "/acceso/clave");
}
