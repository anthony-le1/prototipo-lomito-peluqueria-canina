import Link from "next/link";
import { notFound } from "next/navigation";
import { botonSecundario, tarjeta } from "@/lib/estilos";
import { requerirSesion } from "@/lib/sesion";
import { revocarEnlace } from "./acciones";
import { FormEnlace, FormPeso, FormVacuna } from "./formularios";

const fecha = (d: string) =>
  new Date(d + "T12:00:00-05:00").toLocaleDateString("es-EC", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Guayaquil",
  });

const estaVigente = (e: { revocado_en: string | null; expira_en: string }) =>
  !e.revocado_en && new Date(e.expira_en).getTime() > Date.now();

export default async function FichaMascota(props: PageProps<"/panel/mascotas/[id]">) {
  const { id } = await props.params;
  const { supabase, rol } = await requerirSesion();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: m } = await supabase
    .from("mascotas")
    .select("id, nombre, raza, tamano, alergias, notas_manejo")
    .eq("id", id)
    .maybeSingle();
  if (!m) notFound();
  const administra = rol === "recepcion" || rol === "gerencia";
  const vacuna = rol === "veterinario" || rol === "gerencia";
  const [{ data: vacunas }, { data: pesos }, { data: enlaces }] = await Promise.all([
    supabase
      .from("vacunas")
      .select("id, nombre, aplicada_en, proxima_en")
      .eq("mascota_id", id)
      .order("aplicada_en", { ascending: false }),
    supabase
      .from("pesos")
      .select("id, kg, medido_en")
      .eq("mascota_id", id)
      .order("medido_en", { ascending: false })
      .limit(10),
    administra
      ? supabase
          .from("enlaces_carnet")
          .select("id, expira_en, revocado_en, creado_en")
          .eq("mascota_id", id)
          .order("creado_en", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <main className="flex flex-col gap-4">
      <Link href="/panel/mascotas" className="text-sm underline underline-offset-2">
        ← Mascotas
      </Link>
      <h1 className="text-4xl">{m.nombre}</h1>
      <p className="text-muted-foreground">
        {m.raza ?? "Sin raza"} · {m.tamano}
        {m.alergias ? ` · ⚠ ${m.alergias}` : ""}
      </p>
      <div className="grid gap-3 lg:grid-cols-3">
        <section className={`${tarjeta} flex flex-col gap-3`} aria-labelledby="vac">
          <h2 id="vac" className="text-2xl">
            Vacunas
          </h2>
          <ul className="text-sm">
            {vacunas?.length === 0 && <li>Sin registros.</li>}
            {vacunas?.map((v) => (
              <li key={v.id}>
                <b>{v.nombre}</b> · {fecha(v.aplicada_en)}
                {v.proxima_en ? ` · refuerzo ${fecha(v.proxima_en)}` : ""}
              </li>
            ))}
          </ul>
          {vacuna ? (
            <FormVacuna mascota={id} />
          ) : (
            <p className="text-sm text-muted-foreground">Las vacunas las registra veterinaria.</p>
          )}
        </section>
        <section className={`${tarjeta} flex flex-col gap-3`} aria-labelledby="peso">
          <h2 id="peso" className="text-2xl">
            Peso
          </h2>
          <ul className="text-sm">
            {pesos?.length === 0 && <li>Sin registros.</li>}
            {pesos?.map((p) => (
              <li key={p.id}>
                {Number(p.kg)} kg · {fecha(p.medido_en)}
              </li>
            ))}
          </ul>
          <FormPeso mascota={id} />
        </section>
        {administra && (
          <section className={`${tarjeta} flex flex-col gap-3`} aria-labelledby="enl">
            <h2 id="enl" className="text-2xl">
              Carnet para el dueño
            </h2>
            <FormEnlace mascota={id} />
            <ul className="flex flex-col gap-2 text-sm">
              {enlaces?.map((e) => {
                const vigente = estaVigente(e);
                return (
                  <li key={e.id} className="flex flex-wrap items-center gap-2">
                    <span>
                      {e.revocado_en
                        ? "Revocado"
                        : vigente
                          ? `Vigente hasta ${new Date(e.expira_en).toLocaleDateString("es-EC", { timeZone: "America/Guayaquil" })}`
                          : "Vencido"}
                    </span>
                    {vigente && (
                      <form action={revocarEnlace}>
                        <input type="hidden" name="enlace" value={e.id} />
                        <input type="hidden" name="mascota" value={id} />
                        <button className={botonSecundario}>Revocar</button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
