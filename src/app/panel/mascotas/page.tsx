import Link from "next/link";
import { botonSecundario, tarjeta } from "@/lib/estilos";
import { requerirSesion } from "@/lib/sesion";
import { guardarNotas } from "./acciones";

const campoP = "h-10 w-full rounded-full border border-input bg-card px-3 text-sm";

export default async function Mascotas(props: PageProps<"/panel/mascotas">) {
  const { supabase, rol } = await requerirSesion();
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const edita = rol !== "peluquero";

  let consulta = supabase
    .from("mascotas")
    .select("id, nombre, raza, tamano, alergias, notas_manejo, duenos(nombre, celular)")
    .eq("activo", true)
    .order("nombre")
    .limit(60);
  if (q) consulta = consulta.ilike("nombre", `%${q.replace(/[%_]/g, "")}%`);
  const { data } = await consulta;

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-4xl">Mascotas</h1>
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
      <form className="flex max-w-md gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nombre"
          aria-label="Buscar mascota"
          className={campoP}
        />
        <button className={botonSecundario}>Buscar</button>
      </form>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data?.length === 0 && <p className={tarjeta}>No hay mascotas.</p>}
        {data?.map((m) => {
          const dueno = m.duenos as unknown as { nombre: string; celular: string } | null;
          return (
            <form key={m.id} action={guardarNotas} className={`${tarjeta} flex flex-col gap-2`}>
              <input type="hidden" name="id" value={m.id} />
              <h2 className="text-2xl">
                <Link
                  href={`/panel/mascotas/${m.id}`}
                  className="underline-offset-2 hover:underline"
                >
                  {m.nombre}
                </Link>
              </h2>
              <p className="text-sm text-muted-foreground">
                {m.raza ?? "Sin raza"}
                {dueno ? ` · ${dueno.nombre} · ${dueno.celular}` : ""}
              </p>
              {edita ? (
                <>
                  <select
                    name="tamano"
                    defaultValue={m.tamano}
                    aria-label="Tamaño"
                    className={campoP}
                  >
                    <option value="pequeno">Pequeño</option>
                    <option value="mediano">Mediano</option>
                    <option value="grande">Grande</option>
                  </select>
                  <input
                    name="alergias"
                    defaultValue={m.alergias ?? ""}
                    placeholder="Alergias"
                    aria-label="Alergias"
                    maxLength={300}
                    className={campoP}
                  />
                  <input
                    name="notas"
                    defaultValue={m.notas_manejo ?? ""}
                    placeholder="Notas de manejo"
                    aria-label="Notas de manejo"
                    maxLength={500}
                    className={campoP}
                  />
                  <button className={`${botonSecundario} w-fit`}>Guardar</button>
                </>
              ) : (
                <>
                  <p className="text-sm">Tamaño: {m.tamano}</p>
                  {m.alergias && <p className="text-sm font-medium">⚠ Alergias: {m.alergias}</p>}
                  <p className="text-sm">Manejo: {m.notas_manejo ?? "sin notas"}</p>
                </>
              )}
            </form>
          );
        })}
      </div>
    </main>
  );
}
