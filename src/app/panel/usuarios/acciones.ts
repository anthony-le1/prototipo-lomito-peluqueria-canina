"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requerirRol } from "@/lib/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";

const ROLES = ["recepcion", "peluquero", "veterinario", "gerencia"] as const;
const DESTINO = "/panel/usuarios";

function volver(tipo: "ok" | "error", texto: string): never {
  redirect(`${DESTINO}?${tipo}=${encodeURIComponent(texto)}`);
}

const esquemaInvitar = z.object({
  correo: z.string().trim().email().max(254),
  nombre: z.string().trim().min(1).max(120),
  rol: z.enum(ROLES),
});

export async function invitar(datos: FormData) {
  // Solo gerencia con dos pasos. El negocio lo decide la base, desde la sesión.
  const { supabase } = await requerirRol("gerencia");
  const parsed = esquemaInvitar.safeParse({
    correo: datos.get("correo"),
    nombre: datos.get("nombre"),
    rol: datos.get("rol"),
  });
  if (!parsed.success) volver("error", "Revisa el nombre, el correo y el rol.");
  const { correo, nombre, rol } = parsed.data;

  const admin = crearClienteAdmin();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(correo);
  if (error || !data.user)
    volver("error", "No se pudo invitar. Puede que el correo ya tenga cuenta.");

  const { error: errorPerfil } = await supabase.rpc("crear_perfil_invitado", {
    p_usuario: data.user.id,
    p_nombre: nombre,
    p_rol: rol,
  });
  if (errorPerfil) {
    await admin.auth.admin.deleteUser(data.user.id);
    volver("error", "No se pudo crear el perfil. Inténtalo de nuevo.");
  }

  revalidatePath(DESTINO);
  volver("ok", "Invitación enviada. La persona recibirá un correo para crear su contraseña.");
}

const esquemaRol = z.object({ id: z.string().uuid(), rol: z.enum(ROLES) });

export async function cambiarRol(datos: FormData) {
  const { supabase } = await requerirRol("gerencia");
  const parsed = esquemaRol.safeParse({ id: datos.get("id"), rol: datos.get("rol") });
  if (!parsed.success) volver("error", "Datos no válidos.");
  const { error } = await supabase.rpc("cambiar_rol_usuario", {
    p_usuario: parsed.data.id,
    p_rol: parsed.data.rol,
  });
  if (error) volver("error", "No se pudo cambiar el rol.");
  revalidatePath(DESTINO);
  volver("ok", "Rol actualizado.");
}

const esquemaEstado = z.object({ id: z.string().uuid(), activo: z.enum(["true", "false"]) });

export async function cambiarEstado(datos: FormData) {
  const { supabase } = await requerirRol("gerencia");
  const parsed = esquemaEstado.safeParse({ id: datos.get("id"), activo: datos.get("activo") });
  if (!parsed.success) volver("error", "Datos no válidos.");
  const { error } = await supabase.rpc("cambiar_estado_usuario", {
    p_usuario: parsed.data.id,
    p_activo: parsed.data.activo === "true",
  });
  if (error) volver("error", "No se pudo cambiar el estado.");
  revalidatePath(DESTINO);
  volver("ok", parsed.data.activo === "true" ? "Usuario activado." : "Usuario desactivado.");
}
