import { boton, botonSecundario, campo, tarjeta } from "@/lib/estilos";
import { requerirRol } from "@/lib/sesion";
import { cambiarEstado, cambiarRol, invitar } from "./acciones";

const ROLES = [
  ["recepcion", "Recepción"],
  ["peluquero", "Peluquero"],
  ["veterinario", "Veterinario"],
  ["gerencia", "Gerencia"],
] as const;

export default async function Usuarios(props: PageProps<"/panel/usuarios">) {
  const { supabase, usuarioId } = await requerirRol("gerencia");
  const { ok, error } = await props.searchParams;
  const { data: perfiles } = await supabase
    .from("perfiles")
    .select("id, nombre, rol, activo")
    .order("creado_en");

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-4xl">Usuarios</h1>

      {typeof ok === "string" && (
        <p role="status" className="rounded-2xl bg-celeste p-4 text-sm font-medium">
          {ok}
        </p>
      )}
      {typeof error === "string" && (
        <p role="alert" className="rounded-2xl bg-durazno-claro p-4 text-sm font-medium">
          {error}
        </p>
      )}

      <section className={tarjeta} aria-labelledby="invitar">
        <h2 id="invitar" className="mb-4 text-2xl">
          Invitar a una persona
        </h2>
        <form action={invitar} className="grid gap-3 md:grid-cols-[1fr_1fr_14rem_auto]">
          <input
            name="nombre"
            placeholder="Nombre"
            aria-label="Nombre"
            required
            maxLength={120}
            className={campo}
          />
          <input
            name="correo"
            type="email"
            placeholder="Correo"
            aria-label="Correo"
            required
            className={campo}
          />
          <select name="rol" aria-label="Rol" defaultValue="recepcion" className={campo}>
            {ROLES.map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </select>
          <button type="submit" className={boton}>
            Invitar
          </button>
        </form>
      </section>

      <section className={tarjeta} aria-labelledby="equipo">
        <h2 id="equipo" className="mb-4 text-2xl">
          Equipo
        </h2>
        <ul className="divide-y divide-border">
          {perfiles?.map((p) => {
            const yo = p.id === usuarioId;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-48 flex-1">
                  <b>{p.nombre}</b>{" "}
                  {yo && <span className="text-sm text-muted-foreground">(tú)</span>}
                  <div className="text-sm text-muted-foreground">
                    {p.activo ? "Activo" : "Desactivado"}
                  </div>
                </div>
                {!yo && (
                  <>
                    <form action={cambiarRol} className="flex gap-2">
                      <input type="hidden" name="id" value={p.id} />
                      <select
                        name="rol"
                        aria-label={`Rol de ${p.nombre}`}
                        defaultValue={p.rol}
                        className="h-10 rounded-full border border-input bg-card px-4 text-sm"
                      >
                        {ROLES.map(([valor, etiqueta]) => (
                          <option key={valor} value={valor}>
                            {etiqueta}
                          </option>
                        ))}
                      </select>
                      <button type="submit" className={botonSecundario}>
                        Cambiar rol
                      </button>
                    </form>
                    <form action={cambiarEstado}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="activo" value={String(!p.activo)} />
                      <button type="submit" className={botonSecundario}>
                        {p.activo ? "Desactivar" : "Activar"}
                      </button>
                    </form>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
