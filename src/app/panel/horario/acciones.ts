"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirRol } from "@/lib/sesion";

const hora = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function guardarHorario(datos: FormData) {
  const { supabase } = await requerirRol("gerencia");
  let error = false;
  for (let dia = 0; dia < 7; dia++) {
    const abre = String(datos.get(`abre${dia}`) ?? "");
    const cierra = String(datos.get(`cierra${dia}`) ?? "");
    const cerrado = datos.get(`cerrado${dia}`) === "on" || (!abre && !cierra);
    if (!cerrado && !(hora.test(abre) && hora.test(cierra) && abre < cierra)) {
      error = true;
      continue;
    }
    const { error: e } = await supabase.rpc("guardar_horario", {
      p_dia: dia,
      p_abre: cerrado ? null : abre,
      p_cierra: cerrado ? null : cierra,
    });
    if (e) error = true;
  }
  revalidatePath("/panel/horario");
  redirect(
    error
      ? "/panel/horario?error=Revisa+las+horas:+abrir+debe+ser+antes+de+cerrar."
      : "/panel/horario?ok=Horario+guardado.",
  );
}
