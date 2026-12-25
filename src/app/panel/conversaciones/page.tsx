import { botonSecundario, tarjeta } from "@/lib/estilos";
import { requerirRol } from "@/lib/sesion";
import { devolverAlAsistente, recordatorioEnviado } from "./acciones";

export const metadata = { title: "Conversaciones · Lomito" };

const MOTIVO = {
  emergencia: "Emergencia",
  pidio_persona: "Pidió una persona",
  no_entendido: "No se entendió",
} as const;
const hora = (iso: string) =>
  new Date(iso).toLocaleString("es-EC", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Guayaquil",
  });
const fecha = (d: string) =>
  new Date(d + "T12:00:00-05:00").toLocaleDateString("es-EC", {
    day: "numeric",
    month: "short",
    timeZone: "America/Guayaquil",
  });
const wa = (celular: string, texto: string) =>
  `https://wa.me/593${celular.replace(/^0/, "")}?text=${encodeURIComponent(texto)}`;

export default async function Conversaciones(props: PageProps<"/panel/conversaciones">) {
  const { supabase } = await requerirRol("recepcion", "gerencia");
  const sp = await props.searchParams;
  const [{ data: convs }, { data: vacunas }] = await Promise.all([
    supabase
      .from("conversaciones")
      .select("id, contacto, estado, motivo_humano, ultimo_mensaje_en")
      .eq("estado", "humano")
      .order("ultimo_mensaje_en", { ascending: false }),
    supabase.rpc("vacunas_por_recordar"),
  ]);
  const ids = (convs ?? []).map((c) => c.id);
  const { data: msgs } = ids.length
    ? await supabase
        .from("mensajes")
        .select("conversacion_id, direccion, contenido, creado_en")
        .in("conversacion_id", ids)
        .order("creado_en", { ascending: false })
        .limit(60)
    : { data: [] };

  return (
    <main className="flex flex-col gap-5">
      <h1 className="text-4xl">Conversaciones y recordatorios</h1>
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

      <section aria-labelledby="personas" className="flex flex-col gap-3">
        <h2 id="personas" className="text-2xl">
          Esperan a una persona
        </h2>
        {convs?.length === 0 && <p className={tarjeta}>Ninguna conversación espera respuesta.</p>}
        <div className="grid gap-3 md:grid-cols-2">
          {convs?.map((c) => (
            <article key={c.id} className={`${tarjeta} flex flex-col gap-2`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <b className={c.motivo_humano === "emergencia" ? "text-destructive" : ""}>
                  {c.motivo_humano ? MOTIVO[c.motivo_humano as keyof typeof MOTIVO] : "Atención"}
                </b>
                <span className="text-sm text-muted-foreground">{hora(c.ultimo_mensaje_en)}</span>
              </div>
              <ul className="flex flex-col gap-1 text-sm">
                {msgs
                  ?.filter((m) => m.conversacion_id === c.id)
                  .slice(0, 3)
                  .reverse()
                  .map((m) => (
                    <li key={m.creado_en + m.direccion}>
                      {m.direccion === "entrante" ? "Cliente" : "Asistente"}: {m.contenido}
                    </li>
                  ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/${c.contacto}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={botonSecundario}
                >
                  Responder en WhatsApp
                </a>
                <form action={devolverAlAsistente}>
                  <input type="hidden" name="conversacion" value={c.id} />
                  <button className={botonSecundario}>Devolver al asistente</button>
                </form>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="vacunas" className="flex flex-col gap-3">
        <h2 id="vacunas" className="text-2xl">
          Refuerzos de vacunas por recordar
        </h2>
        <p className="text-sm text-muted-foreground">
          Solo aparecen dueños que aceptaron avisos. Cada recordatorio sale una sola vez.
        </p>
        {vacunas?.length === 0 && <p className={tarjeta}>No hay refuerzos próximos.</p>}
        <ul className="flex flex-col gap-2">
          {vacunas?.map(
            (v: {
              vacuna_id: string;
              mascota: string;
              vacuna: string;
              proxima_en: string;
              dueno: string;
              celular: string;
            }) => (
              <li key={v.vacuna_id} className={`${tarjeta} flex flex-wrap items-center gap-3`}>
                <span>
                  <b>{v.mascota}</b> · {v.vacuna} · refuerzo el {fecha(v.proxima_en)} · {v.dueno}
                </span>
                <a
                  href={wa(
                    v.celular,
                    `Hola, a ${v.mascota} le toca el refuerzo de ${v.vacuna} el ${fecha(v.proxima_en)}. ¿Agendamos un turno?`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={botonSecundario}
                >
                  Abrir WhatsApp
                </a>
                <form action={recordatorioEnviado}>
                  <input type="hidden" name="vacuna" value={v.vacuna_id} />
                  <button className={botonSecundario}>Ya lo envié</button>
                </form>
              </li>
            ),
          )}
        </ul>
      </section>
    </main>
  );
}
