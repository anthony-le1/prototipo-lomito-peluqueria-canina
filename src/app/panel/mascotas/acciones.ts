"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requerirRol } from "@/lib/sesion";

const esquema = z.object({
  id: z.string().uuid(),
  tamano: z.enum(["pequeno", "mediano", "grande"]),
  alergias: z.string().trim().max(300),
  notas: z.string().trim().max(500),
});

export async function guardarNotas(datos: FormData) {
  const { supabase } = await requerirRol("recepcion", "veterinario", "gerencia");
  const p = esquema.safeParse(Object.fromEntries(datos));
  if (!p.success) redirect("/panel/mascotas?error=Revisa+los+campos");
  const { error } = await supabase.rpc("guardar_notas_mascota", {
    p_mascota: p.data.id,
    p_alergias: p.data.alergias,
    p_notas_manejo: p.data.notas,
    p_tamano: p.data.tamano,
  });
  revalidatePath("/panel/mascotas");
  redirect(error ? "/panel/mascotas?error=No+se+pudo+guardar" : "/panel/mascotas?ok=Guardado");
}
