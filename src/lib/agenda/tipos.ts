import type { Tamano } from "@/lib/precio";

export type EntradaTurnos = {
  servicio: string;
  tamano: Tamano | null;
  extras: string[];
  fecha: string;
};
export type RespuestaTurnos = { turnos: string[]; error?: string };
export type EstadoReserva =
  { error?: string; ok?: { inicio: string; total: number; mascota: string } } | undefined;

export type AccionTurnos = (e: EntradaTurnos) => Promise<RespuestaTurnos>;
export type AccionReservar = (prev: EstadoReserva, datos: FormData) => Promise<EstadoReserva>;

export const ZONA = "America/Guayaquil";

/** Hora local de Ecuador, «10:30». */
export const horaLocal = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-EC", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: ZONA,
  });

/** «sábado 26 de diciembre», en la hora de Ecuador. */
export const fechaLarga = (iso: string) =>
  new Date(iso).toLocaleDateString("es-EC", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: ZONA,
  });

/** Fecha de hoy en Ecuador como yyyy-mm-dd. */
export const hoyEc = (sumarDias = 0) =>
  new Date(Date.now() + sumarDias * 864e5).toLocaleDateString("en-CA", { timeZone: ZONA });

/** Los dos extremos de un rango de Postgres: ["2026-12-26 15:00:00+00","2026-12-26 16:40:00+00"). */
export function extremos(periodo: string): [string, string] {
  const m = periodo.match(/"([^"]+)","([^"]+)"/);
  if (!m) throw new Error("Periodo no válido");
  return [
    new Date(m[1].replace(" ", "T")).toISOString(),
    new Date(m[2].replace(" ", "T")).toISOString(),
  ];
}
