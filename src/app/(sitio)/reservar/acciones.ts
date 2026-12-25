"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { hashAcceso, ipDe } from "@/lib/acceso/hash";
import type { EntradaTurnos, EstadoReserva, RespuestaTurnos } from "@/lib/agenda/tipos";
import { SLUG } from "@/lib/publico/datos";
import { crearClienteAdmin } from "@/lib/supabase/admin";

// Versión del aviso de privacidad que la persona aceptó. Súbela cuando cambie el texto.
const VERSION_POLITICA = "borrador-2026-12";

async function huella(prefijo: string) {
  const ip = ipDe((await headers()).get("x-forwarded-for")) ?? "sin-ip";
  return hashAcceso(`${prefijo}:${ip}`);
}

const esquemaTurnos = z.object({
  servicio: z.string().uuid(),
  tamano: z.enum(["pequeno", "mediano", "grande"]).nullable(),
  extras: z.array(z.string().uuid()).max(10),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function consultarTurnos(entrada: EntradaTurnos): Promise<RespuestaTurnos> {
  const p = esquemaTurnos.safeParse(entrada);
  if (!p.success) return { turnos: [], error: "Datos no válidos." };
  const admin = crearClienteAdmin();
  const { data: libre } = await admin.rpc("limitar_peticion", {
    p_clave_hash: await huella("turnos"),
    p_max: 90,
    p_ventana_seg: 60,
  });
  if (!libre) return { turnos: [], error: "Demasiadas consultas. Espera un momento." };
  const { data, error } = await admin.rpc("turnos_disponibles_web", {
    p_slug: SLUG(),
    p_servicio: p.data.servicio,
    p_tamano: p.data.tamano ?? "",
    p_extras: p.data.extras,
    p_fecha: p.data.fecha,
  });
  if (error) return { turnos: [] };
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

export async function reservarWeb(_: EstadoReserva, datos: FormData): Promise<EstadoReserva> {
  if (datos.get("privacidad") !== "on")
    return { error: "Acepta el aviso de privacidad para reservar." };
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
  if (!p.success)
    return { error: "Revisa los datos: el nombre, el celular y el correo deben ser válidos." };
  const extras = datos
    .getAll("extras")
    .map(String)
    .filter((e) => z.string().uuid().safeParse(e).success);

  const admin = crearClienteAdmin();
  const { data: libre } = await admin.rpc("limitar_peticion", {
    p_clave_hash: await huella("reserva"),
    p_max: 5,
    p_ventana_seg: 600,
  });
  if (!libre)
    return {
      error: "Hiciste varias reservas seguidas. Espera unos minutos o escríbenos por WhatsApp.",
    };

  const d = p.data;
  const { data: id, error } = await admin.rpc("reservar_turno_web", {
    p_slug: SLUG(),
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
    p_version_politica: VERSION_POLITICA,
  });
  if (error) {
    if (error.code === "LT001") return { error: "Ese turno acaba de ocuparse. Elige otra hora." };
    if (error.code === "22023") return { error: error.message };
    return { error: "No se pudo reservar. Inténtalo de nuevo o escríbenos por WhatsApp." };
  }
  const { data: cita } = await admin.from("citas").select("total").eq("id", id).single();
  return { ok: { inicio: d.inicio, total: Number(cita?.total ?? 0), mascota: d.mascota } };
}
