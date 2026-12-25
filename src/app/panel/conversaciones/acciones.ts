"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requerirRol } from "@/lib/sesion";

const uuid = z.string().uuid();

function volver(error: boolean, ok: string): never {
  revalidatePath("/panel/conversaciones");
  redirect(
    error
      ? "/panel/conversaciones?error=No+se+pudo+completar+la+acci%C3%B3n"
      : `/panel/conversaciones?ok=${ok}`,
  );
}

export async function devolverAlAsistente(datos: FormData) {
  const { supabase } = await requerirRol("recepcion", "gerencia");
  const id = uuid.safeParse(datos.get("conversacion"));
  if (!id.success) volver(true, "");
  const { error } = await supabase.rpc("devolver_a_asistente", { p_conversacion: id.data });
  volver(!!error, "Devuelta+al+asistente");
}

export async function recordatorioEnviado(datos: FormData) {
  const { supabase } = await requerirRol("recepcion", "gerencia");
  const id = uuid.safeParse(datos.get("vacuna"));
  if (!id.success) volver(true, "");
  const { error } = await supabase.rpc("marcar_recordatorio_enviado", { p_vacuna: id.data });
  volver(!!error, "Recordatorio+marcado");
}
