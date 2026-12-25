import "server-only";
import { resumenHorario, type FilaHorario } from "@/lib/horario";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import type { ServicioAgente } from "./agente";

/** Servicios visibles en la web con su precio mínimo, del negocio indicado (viene del número, no del mensaje). */
export async function serviciosDe(negocioId: string): Promise<ServicioAgente[]> {
  const { data } = await crearClienteAdmin()
    .from("servicios")
    .select("nombre, precio_base, visible_en_web, activo, orden, servicio_tamanos(recargo)")
    .eq("negocio_id", negocioId)
    .eq("activo", true)
    .eq("visible_en_web", true)
    .order("orden");
  return (data ?? []).map((s) => {
    const recargos = (s.servicio_tamanos as { recargo: number }[]).map((t) => Number(t.recargo));
    return {
      nombre: s.nombre,
      desde: Number(s.precio_base) + (recargos.length ? Math.min(...recargos) : 0),
    };
  });
}

export async function horarioDe(
  negocioId: string,
): Promise<{ horario: string[]; direccion: string | null }> {
  const admin = crearClienteAdmin();
  const [{ data: h }, { data: n }] = await Promise.all([
    admin.from("horario_atencion").select("dia_semana, abre, cierra").eq("negocio_id", negocioId),
    admin.from("negocios").select("direccion").eq("id", negocioId).single(),
  ]);
  return { horario: resumenHorario((h ?? []) as FilaHorario[]), direccion: n?.direccion ?? null };
}
