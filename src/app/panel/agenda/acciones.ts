"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { EntradaTurnos, EstadoReserva, RespuestaTurnos } from "@/lib/agenda/tipos";
import { requerirRol } from "@/lib/sesion";

const esquemaTurnos = z.object({
  servicio: z.string().uuid(),
  tamano: z.enum(["pequeno", "mediano", "grande"]).nullable(),
  extras: z.array(z.string().uuid()).max(10),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function consultarTurnosPanel(entrada: EntradaTurnos): Promise<RespuestaTurnos> {
  const { supabase } = await requerirRol("recepcion", "gerencia");
  const p = esquemaTurnos.safeParse(entrada);
  if (!p.success) return { turnos: [] };
  const { data } = await supabase.rpc("turnos_disponibles", {
    p_servicio: p.data.servicio,
    p_tamano: p.data.tamano ?? "",
    p_extras: p.data.extras,
    p_fecha: p.data.fecha,
  });
  return { turnos: (data ?? []).map((t: { inicio: string }) => t.inicio) };
}

const esquemaReserva = z.object({
  servicio: z.string().uuid(),
  tamano: z.enum(["pequeno", "mediano", "grande"]).optional(),
  inicio: z.string().datetime({ offset: true }),
  mascota: z.string().trim().min(1).max(60),
  raza: z.string().trim().max(60),
  nombre: z.string().trim().min(1).max(120),
  celular: z.string().trim().min(8).max(20),
  correo: z
    .string()
    .trim()
    .max(254)
    .refine((c) => c === "" || z.string().email().safeParse(c).success),
});

export async function reservarPanel(_: EstadoReserva, datos: FormData): Promise<EstadoReserva> {
  const { supabase } = await requerirRol("recepcion", "gerencia");
  if (datos.get("privacidad") !== "on")
    return { error: "Confirma que el dueño aceptó el aviso de privacidad." };
  const p = esquemaReserva.safeParse({
    servicio: datos.get("servicio"),
    tamano: datos.get("tamano") ?? undefined,
    inicio: datos.get("inicio"),
    mascota: datos.get("mascota"),
    raza: datos.get("raza") ?? "",
    nombre: datos.get("nombre"),
    celular: datos.get("celular"),
    correo: datos.get("correo") ?? "",
  });
  if (!p.success) return { error: "Revisa los datos del formulario." };
  const extras = datos
    .getAll("extras")
    .map(String)
    .filter((e) => z.string().uuid().safeParse(e).success);
  const d = p.data;
  const { data: id, error } = await supabase.rpc("reservar_turno", {
    p_servicio: d.servicio,
    p_tamano: d.tamano ?? "",
    p_extras: extras,
    p_inicio: d.inicio,
    p_nombre: d.nombre,
    p_celular: d.celular,
    p_correo: d.correo,
    p_mascota: d.mascota,
    p_raza: d.raza,
    p_acepta_avisos: datos.get("avisos") === "on",
  });
  if (error) {
    if (error.code === "LT001") return { error: "Ese turno acaba de ocuparse. Elige otra hora." };
    if (error.code === "22023") return { error: error.message };
    return { error: "No se pudo reservar." };
  }
  const { data: cita } = await supabase.from("citas").select("total").eq("id", id).single();
  revalidatePath("/panel/agenda");
  return { ok: { inicio: d.inicio, total: Number(cita?.total ?? 0), mascota: d.mascota } };
}

const esquemaEstado = z.object({
  id: z.string().uuid(),
  estado: z.enum(["confirmada", "cancelada", "no_asistio"]),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function cambiarEstadoCita(datos: FormData) {
  const { supabase } = await requerirRol("recepcion", "gerencia");
  const p = esquemaEstado.safeParse(Object.fromEntries(datos));
  if (!p.success) redirect("/panel/agenda?error=Datos+no+v%C3%A1lidos");
  const { error } = await supabase.rpc("cambiar_estado_cita", {
    p_cita: p.data.id,
    p_estado: p.data.estado,
  });
  revalidatePath("/panel/agenda");
  redirect(
    `/panel/agenda?fecha=${p.data.fecha}${error ? "&error=No+se+pudo+cambiar+el+estado" : ""}`,
  );
}
