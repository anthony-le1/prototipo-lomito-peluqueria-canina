import Link from "next/link";
import { FormularioReserva } from "@/components/formulario-reserva";
import { botonSecundario, tarjeta } from "@/lib/estilos";
import { extremos, fechaLarga, horaLocal, hoyEc } from "@/lib/agenda/tipos";
import { dinero, type ExtraWeb, type ServicioWeb } from "@/lib/precio";
import { requerirSesion } from "@/lib/sesion";
import { cambiarEstadoCita, consultarTurnosPanel, reservarPanel } from "./acciones";

const ESTADO = {
  pendiente: "Por confirmar",
  confirmada: "Confirmada",
  cancelada: "Cancelada",
  no_asistio: "No asistió",
  atendida: "Atendida",
} as const;

const sumarDia = (f: string, n: number) =>
  new Date(new Date(f + "T12:00:00-05:00").getTime() + n * 864e5).toLocaleDateString("en-CA", {
    timeZone: "America/Guayaquil",
  });

type Cita = {
  id: string;
  periodo: string;
  total: number;
  estado: keyof typeof ESTADO;
  origen: string;
  mascotas: {
    nombre: string;
    tamano: string;
    alergias: string | null;
    notas_manejo: string | null;
    duenos: { nombre: string; celular: string } | null;
  } | null;
  profesionales: { nombre: string } | null;
  servicios: { nombre: string } | null;
};

export default async function Agenda(props: PageProps<"/panel/agenda">) {
  const { supabase, rol } = await requerirSesion();
  const sp = await props.searchParams;
  const hoy = hoyEc();
  const fecha =
    typeof sp.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha) ? sp.fecha : hoy;
  const gestiona = rol === "recepcion" || rol === "gerencia";

  const { data } = await supabase
    .from("citas")
    .select(
      "id, periodo, total, estado, origen, mascotas(nombre, tamano, alergias, notas_manejo, duenos(nombre, celular)), profesionales(nombre), servicios(nombre)",
    )
    .overlaps("periodo", `[${fecha}T00:00:00-05:00,${sumarDia(fecha, 1)}T00:00:00-05:00)`)
    .order("periodo");
  const citas = ((data ?? []) as unknown as Cita[]).sort((a, b) =>
    extremos(a.periodo)[0].localeCompare(extremos(b.periodo)[0]),
  );

  let servicios: ServicioWeb[] = [];
  let extras: ExtraWeb[] = [];
  if (gestiona) {
    const [{ data: s }, { data: t }, { data: e }] = await Promise.all([
      supabase
        .from("servicios")
        .select("id, nombre, tipo, descripcion, imagen, precio_base, duracion_min, orden")
        .eq("activo", true)
        .order("orden"),
      supabase.from("servicio_tamanos").select("servicio_id, tamano, recargo, minutos_extra"),
      supabase
        .from("extras")
        .select("id, nombre, precio, minutos")
        .eq("activo", true)
        .order("nombre"),
    ]);
    servicios = (s ?? []).map((x) => ({
      ...x,
      precio_base: Number(x.precio_base),
      tamanos: (t ?? []).filter((y) => y.servicio_id === x.id),
    })) as unknown as ServicioWeb[];
    extras = (e ?? []).map((x) => ({ ...x, precio: Number(x.precio) }));
  }

  return (
    <main className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <h1 className="text-4xl">Agenda</h1>
        <nav aria-label="Día" className="flex flex-wrap items-center gap-2 pb-1">
          <Link href={`/panel/agenda?fecha=${sumarDia(fecha, -1)}`} className={botonSecundario}>
            ← Anterior
          </Link>
          <Link href="/panel/agenda" className={botonSecundario}>
            Hoy
          </Link>
          <Link href={`/panel/agenda?fecha=${sumarDia(fecha, 1)}`} className={botonSecundario}>
            Siguiente →
          </Link>
          <form className="flex gap-2">
            <input
              type="date"
              name="fecha"
              defaultValue={fecha}
              aria-label="Ir a un día"
              className="h-10 rounded-full border border-input bg-card px-3 text-sm"
            />
            <button className={botonSecundario}>Ir</button>
          </form>
        </nav>
      </div>
      <p className="capitalize text-muted-foreground">{fechaLarga(`${fecha}T12:00:00-05:00`)}</p>
      {typeof sp.error === "string" && (
        <p role="alert" className="rounded-2xl bg-durazno-claro p-4 text-sm font-medium">
          {sp.error}
        </p>
      )}

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-label="Citas del día">
        {citas.length === 0 && <p className={tarjeta}>No hay citas este día.</p>}
        {citas.map((c) => {
          const [ini, fin] = extremos(c.periodo);
          const m = c.mascotas;
          return (
            <article
              key={c.id}
              className={`${tarjeta} flex flex-col gap-1 ${c.estado === "cancelada" || c.estado === "no_asistio" ? "opacity-60" : ""}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <b className="font-heading text-2xl">
                  {horaLocal(ini)}–{horaLocal(fin)}
                </b>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                  {ESTADO[c.estado]}
                </span>
              </div>
              <p>
                <b>{m?.nombre}</b> · {c.servicios?.nombre} · {m?.tamano}
              </p>
              <p className="text-sm text-muted-foreground">
                Atiende {c.profesionales?.nombre} · {dinero(Number(c.total))} · {c.origen}
              </p>
              {m?.duenos && (
                <p className="text-sm">
                  {m.duenos.nombre} · {m.duenos.celular}
                </p>
              )}
              {m?.alergias && <p className="text-sm font-medium">⚠ Alergias: {m.alergias}</p>}
              {m?.notas_manejo && <p className="text-sm">Manejo: {m.notas_manejo}</p>}
              {gestiona && (c.estado === "pendiente" || c.estado === "confirmada") && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {(c.estado === "pendiente"
                    ? ["confirmada", "cancelada"]
                    : ["cancelada", "no_asistio"]
                  ).map((e) => (
                    <form key={e} action={cambiarEstadoCita}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="estado" value={e} />
                      <input type="hidden" name="fecha" value={fecha} />
                      <button className={botonSecundario}>
                        {e === "confirmada"
                          ? "Confirmar"
                          : e === "cancelada"
                            ? "Cancelar"
                            : "No asistió"}
                      </button>
                    </form>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </section>

      {gestiona && (
        <section aria-labelledby="nueva" className="mt-4">
          <h2 id="nueva" className="mb-3 text-3xl">
            Nueva cita
          </h2>
          <FormularioReserva
            modo="panel"
            servicios={servicios}
            extras={extras}
            consultar={consultarTurnosPanel}
            reservar={reservarPanel}
          />
        </section>
      )}
    </main>
  );
}
