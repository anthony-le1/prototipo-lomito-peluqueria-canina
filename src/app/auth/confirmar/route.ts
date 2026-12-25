import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Destino del enlace del correo de invitación. */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const tipo = request.nextUrl.searchParams.get("type");
  if (!tokenHash || tipo !== "invite") redirect("/acceso?error=enlace");

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.verifyOtp({ type: "invite", token_hash: tokenHash });
  redirect(error ? "/acceso?error=enlace" : "/acceso/clave");
}
