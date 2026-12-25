import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { ExtraWeb, ServicioWeb } from "@/lib/precio";
import type { FilaHorario } from "@/lib/horario";
import { entornoSupabase } from "@/lib/supabase/entorno";

export type NegocioWeb = {
  slug: string;
  nombre: string;
  direccion: string | null;
  whatsapp: string | null;
  zona_horaria: string;
};

/** Lectura pública: usa la clave anónima y solo las vistas web_*, que no tienen costos ni datos personales. */
function publico() {
  const { url, clavePublicable } = entornoSupabase();
  return createClient(url, clavePublicable, { auth: { persistSession: false } });
}

export const SLUG = () => process.env.NEGOCIO_SLUG ?? "lomito-demo";

export async function leerNegocio(): Promise<NegocioWeb | null> {
  const { data } = await publico().from("web_negocio").select("*").eq("slug", SLUG()).maybeSingle();
  return data;
}

export async function leerServicios(): Promise<ServicioWeb[]> {
  const { data } = await publico()
    .from("web_servicios")
    .select("*")
    .eq("negocio", SLUG())
    .order("orden");
  return (data ?? []) as ServicioWeb[];
}

export async function leerExtras(): Promise<ExtraWeb[]> {
  const { data } = await publico()
    .from("web_extras")
    .select("id, nombre, precio, minutos")
    .eq("negocio", SLUG())
    .order("nombre");
  return (data ?? []) as ExtraWeb[];
}

export async function leerHorario(): Promise<FilaHorario[]> {
  const { data } = await publico()
    .from("web_horario")
    .select("dia_semana, abre, cierra")
    .eq("negocio", SLUG());
  return (data ?? []) as FilaHorario[];
}
