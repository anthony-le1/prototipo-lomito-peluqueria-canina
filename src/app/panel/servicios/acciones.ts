"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requerirRol } from "@/lib/sesion";

const DESTINO = "/panel/servicios";
function volver(tipo: "ok" | "error", texto: string): never {
  redirect(`${DESTINO}?${tipo}=${encodeURIComponent(texto)}`);
}

const numero = (min: number, max: number) => z.coerce.number().min(min).max(max);

const esquemaServicio = z.object({
  id: z.string().uuid().or(z.literal("")),
  nombre: z.string().trim().min(1).max(80),
  tipo: z.enum(["bano", "corte", "consulta"]),
  descripcion: z.string().trim().max(300),
  imagen: z
    .string()
    .regex(/^[a-z0-9-]*$/)
    .max(40),
  precio_base: numero(0, 9999),
  duracion_min: numero(5, 600).int(),
  orden: numero(0, 999).int(),
  recargo_mediano: numero(0, 9999),
  recargo_grande: numero(0, 9999),
  min_mediano: numero(0, 600).int(),
  min_grande: numero(0, 600).int(),
});

export async function guardarServicio(datos: FormData) {
  const { supabase } = await requerirRol("gerencia");
  const p = esquemaServicio.safeParse(Object.fromEntries(datos));
  if (!p.success) volver("error", "Revisa los campos del servicio.");
  const d = p.data;
  const { error } = await supabase.rpc("guardar_servicio", {
    p_id: d.id || null,
    p_nombre: d.nombre,
    p_tipo: d.tipo,
    p_descripcion: d.descripcion,
    p_imagen: d.imagen,
    p_precio_base: d.precio_base,
    p_duracion_min: d.duracion_min,
    p_visible_en_web: datos.get("visible") === "on",
    p_activo: datos.get("activo") === "on",
    p_orden: d.orden,
    p_tamanos:
      d.tipo === "consulta"
        ? []
        : [
            { tamano: "pequeno", recargo: 0, minutos_extra: 0 },
            { tamano: "mediano", recargo: d.recargo_mediano, minutos_extra: d.min_mediano },
            { tamano: "grande", recargo: d.recargo_grande, minutos_extra: d.min_grande },
          ],
  });
  if (error) volver("error", "No se pudo guardar el servicio.");
  revalidatePath(DESTINO);
  volver("ok", "Servicio guardado. La web ya muestra el precio nuevo.");
}

const esquemaExtra = z.object({
  id: z.string().uuid().or(z.literal("")),
  nombre: z.string().trim().min(1).max(60),
  precio: numero(0, 9999),
  minutos: numero(0, 600).int(),
});

export async function guardarExtra(datos: FormData) {
  const { supabase } = await requerirRol("gerencia");
  const p = esquemaExtra.safeParse(Object.fromEntries(datos));
  if (!p.success) volver("error", "Revisa los campos del extra.");
  const { error } = await supabase.rpc("guardar_extra", {
    p_id: p.data.id || null,
    p_nombre: p.data.nombre,
    p_precio: p.data.precio,
    p_minutos: p.data.minutos,
    p_activo: datos.get("activo") === "on",
  });
  if (error) volver("error", "No se pudo guardar el extra.");
  revalidatePath(DESTINO);
  volver("ok", "Extra guardado.");
}
