import "server-only";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Rol = "recepcion" | "peluquero" | "veterinario" | "gerencia";

/**
 * Segunda capa de acceso: verifica la sesión en el servidor (la primera es el proxy y
 * la tercera, RLS). Gerencia solo entra con el segundo paso completado.
 */
export async function requerirSesion() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/acceso");

  const { data: perfiles } = await supabase.rpc("mi_perfil");
  const perfil = perfiles?.[0];
  if (!perfil || !perfil.activo) {
    await supabase.auth.signOut();
    redirect("/acceso?error=sin-acceso");
  }

  if (perfil.rol === "gerencia") {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") redirect("/acceso/segundo-paso");
  }

  return { supabase, usuarioId: auth.user.id, nombre: perfil.nombre, rol: perfil.rol as Rol };
}

/** Igual que requerirSesion, pero además exige uno de los roles dados. */
export async function requerirRol(...roles: Rol[]) {
  const sesion = await requerirSesion();
  if (!roles.includes(sesion.rol)) redirect("/panel");
  return sesion;
}
