"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requerirSesion } from "@/lib/sesion";

export type Estado = { error?: string; ok?: string; enlace?: string } | undefined;
const uuid = z.string().uuid();
const fechaIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export async function guardarVacuna(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await requerirSesion();
  const p = z
    .object({
      mascota: uuid,
      nombre: z.string().trim().min(1).max(80),
      aplicada: fechaIso,
      proxima: fechaIso.or(z.literal("")),
    })
    .safeParse(Object.fromEntries(datos));
  if (!p.success) return { error: "Revisa el nombre y las fechas." };
  const { error } = await supabase.rpc("registrar_vacuna", {
    p_mascota: p.data.mascota,
    p_nombre: p.data.nombre,
    p_aplicada: p.data.aplicada,
    p_proxima: p.data.proxima || null,
  });
  if (error)
    return {
      error:
        error.code === "42501"
          ? "Solo veterinaria puede registrar vacunas."
          : "No se pudo guardar. Revisa las fechas.",
    };
  revalidatePath(`/panel/mascotas/${p.data.mascota}`);
  return { ok: "Vacuna registrada." };
}

export async function guardarPeso(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await requerirSesion();
  const p = z
    .object({ mascota: uuid, kg: z.coerce.number().gt(0).lt(150) })
    .safeParse(Object.fromEntries(datos));
  if (!p.success) return { error: "El peso debe estar entre 0 y 150 kg." };
  const { error } = await supabase.rpc("registrar_peso", {
    p_mascota: p.data.mascota,
    p_kg: p.data.kg,
  });
  if (error) return { error: "No se pudo guardar el peso." };
  revalidatePath(`/panel/mascotas/${p.data.mascota}`);
  return { ok: "Peso registrado." };
}

export async function crearEnlace(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await requerirSesion();
  const p = z
    .object({ mascota: uuid, dias: z.coerce.number().int().min(1).max(90) })
    .safeParse(Object.fromEntries(datos));
  if (!p.success) return { error: "La vigencia va de 1 a 90 días." };
  const { data, error } = await supabase.rpc("crear_enlace_carnet", {
    p_mascota: p.data.mascota,
    p_dias: p.data.dias,
  });
  if (error || !data) return { error: "No se pudo crear el enlace." };
  revalidatePath(`/panel/mascotas/${p.data.mascota}`);
  const base = process.env.NEXT_PUBLIC_SITIO_URL ?? "";
  return { ok: "Copia el enlace ahora: no se vuelve a mostrar.", enlace: `${base}/carnet/${data}` };
}

export async function revocarEnlace(datos: FormData) {
  const { supabase } = await requerirSesion();
  const p = z.object({ enlace: uuid, mascota: uuid }).safeParse(Object.fromEntries(datos));
  if (!p.success) return;
  await supabase.rpc("revocar_enlace_carnet", { p_enlace: p.data.enlace });
  revalidatePath(`/panel/mascotas/${p.data.mascota}`);
}
