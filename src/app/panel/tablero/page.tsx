import { extremos, horaLocal, hoyEc } from "@/lib/agenda/tipos";
import { botonSecundario, tarjeta } from "@/lib/estilos";
import { requerirSesion } from "@/lib/sesion";
import { avanzarVisita, marcarAvisoEnviado, recibirMascota } from "./acciones";
import { Refrescar } from "./refrescar";

export const metadata = { title: "Tablero del día · Lomito" };

const COLUMNAS = [
  { estado: "espera", titulo: "En espera", siguiente: "en_proceso", boton: "Empezar" },
  { estado: "en_proceso", titulo: "En proceso", siguiente: "lista", boton: "Dejar lista" },
  { estado: "lista", titulo: "Lista para entregar", siguiente: "entregada", boton: "Entregar" },
] as const;

type Visita = {
  id: string;
  estado: string;
  mascotas: { nombre: string; alergias: string | null; notas_manejo: string | null } | null;
  profesionales: { nombre: string } | null;
  citas: { servicios: { nombre: string } | null } | null;
};

const wa = (celular: string, mascota: string) =>
  `https://wa.me/593${celular.replace(/^0/, "")}?text=${encodeURIComponent(`Hola, ${mascota} ya está lista para retirar. ¡Gracias!`)}`;

export default async function Tablero(props: PageProps<"/panel/tablero">) {
  const { supabase, rol } = await requerirSesion();
  const sp = await props.searchParams;
  const gestiona = rol === "recepcion" || rol === "gerencia";
  const hoy = hoyEc();

  const [{ data: v }, { data: citas }, avisos] = await Promise.all([
    supabase
      .from("visitas")
      .select(
        "id, estado, mascotas(nombre, alergias, notas_manejo), profesionales(nombre), citas(servicios(nombre))",
      )
      .neq("estado", "entregada")
      .order("creado_en"),
    supabase
      .from("citas")
      .select("id, periodo, estado, mascotas(nombre), servicios(nombre), profesionales(nombre)")
      .in("estado", ["pendiente", "confirmada"])
      .overlaps("periodo", `[${hoy}T00:00:00-05:00,${hoy}T23:59:59-05:00]`),
    gestiona ? supabase.rpc("avisos_pendientes") : Promise.resolve({ data: [] }),
  ]);
  const visitas = (v ?? []) as unknown as Visita[];
  const porRecibir = (
    (citas ?? []) as unknown as {
      id: string;
      periodo: string;
      mascotas: { nombre: string } | null;
      servicios: { nombre: string } | null;
      profesionales: { nombre: string } | null;
    }[]
  ).sort((a, b) => extremos(a.periodo)[0].localeCompare(extremos(b.periodo)[0]));
  const pendientes = (avisos.data ?? []) as {
    aviso_id: string;
    mascota: string;
    dueno: string;
    celular: string;
  }[];

  return (
    <main className="flex flex-col gap-4">
      <Refrescar />
      <h1 className="text-4xl">Tablero del día</h1>
      {typeof sp.ok === "string" && (
        <p role="status" className="rounded-2xl bg-celeste p-4 text-sm font-medium">
          {sp.ok}
        </p>
      )}
      {typeof sp.error === "string" && (
        <p role="alert" className="rounded-2xl bg-durazno-claro p-4 text-sm font-medium">
          {sp.error}
        </p>
      )}

      {pendientes.length > 0 && (
        <section
          aria-label="Avisos por enviar"
          className="rounded-[var(--radius)] bg-secondary p-5"
        >
          <h2 className="mb-3 text-2xl">Avisar por WhatsApp</h2>
          <ul className="flex flex-col gap-2">
            {pendientes.map((a) => (
              <li key={a.aviso_id} className="flex flex-wrap items-center gap-3">
                <span>
                  <b>{a.mascota}</b> está lista · {a.dueno}
                </span>
                <a
                  href={wa(a.celular, a.mascota)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={botonSecundario}
                >
                  Abrir WhatsApp
                </a>
                <form action={marcarAvisoEnviado}>
                  <input type="hidden" name="aviso" value={a.aviso_id} />
                  <button className={botonSecundario}>Ya lo envié</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-3 lg:grid-cols-4">
        <section aria-labelledby="por-recibir" className="flex flex-col gap-3">
          <h2 id="por-recibir" className="text-2xl">
            Por recibir
          </h2>
          {porRecibir.length === 0 && <p className={tarjeta}>Sin citas pendientes hoy.</p>}
          {porRecibir.map((c) => (
            <article key={c.id} className={`${tarjeta} flex flex-col gap-1`}>
              <b className="font-heading text-xl">
                {horaLocal(extremos(c.periodo)[0])} · {c.mascotas?.nombre}
              </b>
              <p className="text-sm text-muted-foreground">
                {c.servicios?.nombre} · {c.profesionales?.nombre}
              </p>
              {gestiona && (
                <form action={recibirMascota}>
                  <input type="hidden" name="cita" value={c.id} />
                  <button className={`${botonSecundario} mt-2`}>Recibir</button>
                </form>
              )}
            </article>
          ))}
        </section>

        {COLUMNAS.map((col) => (
          <section key={col.estado} aria-labelledby={col.estado} className="flex flex-col gap-3">
            <h2 id={col.estado} className="text-2xl">
              {col.titulo}
            </h2>
            {visitas
              .filter((x) => x.estado === col.estado)
              .map((x) => (
                <article key={x.id} className={`${tarjeta} flex flex-col gap-1`}>
                  <b className="font-heading text-xl">{x.mascotas?.nombre}</b>
                  <p className="text-sm text-muted-foreground">
                    {x.citas?.servicios?.nombre} · {x.profesionales?.nombre}
                  </p>
                  {x.mascotas?.alergias && (
                    <p className="text-sm font-medium">⚠ Alergias: {x.mascotas.alergias}</p>
                  )}
                  {x.mascotas?.notas_manejo && (
                    <p className="text-sm">Manejo: {x.mascotas.notas_manejo}</p>
                  )}
                  {(col.siguiente !== "entregada" || gestiona) && (
                    <form action={avanzarVisita}>
                      <input type="hidden" name="visita" value={x.id} />
                      <input type="hidden" name="estado" value={col.siguiente} />
                      <button className={`${botonSecundario} mt-2`}>{col.boton}</button>
                    </form>
                  )}
                </article>
              ))}
          </section>
        ))}
      </div>
    </main>
  );
}
