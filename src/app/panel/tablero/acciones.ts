"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requerirSesion } from "@/lib/sesion";

const uuid = z.string().uuid();

function terminar(error: boolean, ok: string): never {
  revalidatePath("/panel/tablero");
  redirect(
    error ? "/panel/tablero?error=No+se+pudo+completar+la+acci%C3%B3n" : `/panel/tablero?ok=${ok}`,
  );
}

export async function recibirMascota(datos: FormData) {
  const { supabase } = await requerirSesion();
  const id = uuid.safeParse(datos.get("cita"));
  if (!id.success) terminar(true, "");
  const { error } = await supabase.rpc("iniciar_visita", { p_cita: id.data });
  terminar(!!error, "Mascota+recibida");
}

const esquemaAvance = z.object({
  visita: uuid,
  estado: z.enum(["en_proceso", "lista", "entregada"]),
});

export async function avanzarVisita(datos: FormData) {
  const { supabase } = await requerirSesion();
  const p = esquemaAvance.safeParse(Object.fromEntries(datos));
  if (!p.success) terminar(true, "");
  const { error } = await supabase.rpc("avanzar_visita", {
    p_visita: p.data.visita,
    p_estado: p.data.estado,
  });
  terminar(!!error, "Listo");
}

export async function marcarAvisoEnviado(datos: FormData) {
  const { supabase } = await requerirSesion();
  const id = uuid.safeParse(datos.get("aviso"));
  if (!id.success) terminar(true, "");
  const { error } = await supabase.rpc("marcar_aviso_enviado", { p_aviso: id.data });
  terminar(!!error, "Aviso+marcado");
}
