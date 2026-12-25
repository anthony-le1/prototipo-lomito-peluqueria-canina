import { botonSecundario, tarjeta } from "@/lib/estilos";
import { requerirRol } from "@/lib/sesion";
import { guardarExtra, guardarServicio } from "./acciones";

const pequeno = "h-10 w-full rounded-full border border-input bg-card px-3 text-sm";

export default async function Servicios(props: PageProps<"/panel/servicios">) {
  const { supabase } = await requerirRol("gerencia");
  const { ok, error } = await props.searchParams;
  const [{ data: servicios }, { data: tamanos }, { data: extras }] = await Promise.all([
    supabase.from("servicios").select("*").order("orden"),
    supabase.from("servicio_tamanos").select("*"),
    supabase.from("extras").select("*").order("nombre"),
  ]);
  const nuevo = {
    id: "",
    nombre: "",
    tipo: "bano",
    descripcion: "",
    imagen: "",
    precio_base: 0,
    duracion_min: 60,
    orden: 0,
    visible_en_web: true,
    activo: true,
  };

  const formulario = (s: typeof nuevo, titulo: string) => {
    const t = (tam: string) => tamanos?.find((x) => x.servicio_id === s.id && x.tamano === tam);
    return (
      <form
        key={s.id || "nuevo"}
        action={guardarServicio}
        className={`${tarjeta} grid gap-3 md:grid-cols-4`}
      >
        <input type="hidden" name="id" value={s.id} />
        <h3 className="text-xl md:col-span-4">{titulo}</h3>
        <label className="text-sm md:col-span-2">
          Nombre
          <input
            name="nombre"
            defaultValue={s.nombre}
            required
            maxLength={80}
            className={pequeno}
          />
        </label>
        <label className="text-sm">
          Tipo
          <select name="tipo" defaultValue={s.tipo} className={pequeno}>
            <option value="bano">Baño</option>
            <option value="corte">Corte</option>
            <option value="consulta">Consulta</option>
          </select>
        </label>
        <label className="text-sm">
          Orden
          <input name="orden" type="number" min={0} defaultValue={s.orden} className={pequeno} />
        </label>
        <label className="text-sm md:col-span-3">
          Descripción
          <input
            name="descripcion"
            defaultValue={s.descripcion ?? ""}
            maxLength={300}
            className={pequeno}
          />
        </label>
        <label className="text-sm">
          Foto (nombre, ej. osito)
          <input
            name="imagen"
            defaultValue={s.imagen ?? ""}
            pattern="[a-z0-9-]*"
            className={pequeno}
          />
        </label>
        <label className="text-sm">
          Precio base ($)
          <input
            name="precio_base"
            type="number"
            step="0.01"
            min={0}
            defaultValue={s.precio_base}
            required
            className={pequeno}
          />
        </label>
        <label className="text-sm">
          Duración (min)
          <input
            name="duracion_min"
            type="number"
            min={5}
            defaultValue={s.duracion_min}
            required
            className={pequeno}
          />
        </label>
        <label className="text-sm">
          Recargo mediano ($)
          <input
            name="recargo_mediano"
            type="number"
            step="0.01"
            min={0}
            defaultValue={t("mediano")?.recargo ?? 0}
            className={pequeno}
          />
        </label>
        <label className="text-sm">
          Recargo grande ($)
          <input
            name="recargo_grande"
            type="number"
            step="0.01"
            min={0}
            defaultValue={t("grande")?.recargo ?? 0}
            className={pequeno}
          />
        </label>
        <label className="text-sm">
          Minutos extra, mediano
          <input
            name="min_mediano"
            type="number"
            min={0}
            defaultValue={t("mediano")?.minutos_extra ?? 0}
            className={pequeno}
          />
        </label>
        <label className="text-sm">
          Minutos extra, grande
          <input
            name="min_grande"
            type="number"
            min={0}
            defaultValue={t("grande")?.minutos_extra ?? 0}
            className={pequeno}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="visible" defaultChecked={s.visible_en_web} /> Visible en la
          web
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="activo" defaultChecked={s.activo} /> Activo
        </label>
        <button type="submit" className={`${botonSecundario} md:col-start-4`}>
          Guardar
        </button>
      </form>
    );
  };

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-4xl">Servicios y precios</h1>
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
      {servicios?.map((s) => formulario(s as typeof nuevo, s.nombre))}
      {formulario(nuevo, "Nuevo servicio")}

      <h2 className="mt-4 text-3xl">Extras</h2>
      <div className={tarjeta}>
        <ul className="divide-y divide-border">
          {[...(extras ?? []), { id: "", nombre: "", precio: 0, minutos: 0, activo: true }].map(
            (e) => (
              <li key={e.id || "nuevo"}>
                <form
                  action={guardarExtra}
                  className="grid items-end gap-2 py-3 md:grid-cols-[2fr_1fr_1fr_auto_auto]"
                >
                  <input type="hidden" name="id" value={e.id} />
                  <label className="text-sm">
                    {e.id ? "Nombre" : "Nuevo extra"}
                    <input name="nombre" defaultValue={e.nombre} required className={pequeno} />
                  </label>
                  <label className="text-sm">
                    Precio ($)
                    <input
                      name="precio"
                      type="number"
                      step="0.01"
                      min={0}
                      defaultValue={e.precio}
                      className={pequeno}
                    />
                  </label>
                  <label className="text-sm">
                    Minutos
                    <input
                      name="minutos"
                      type="number"
                      min={0}
                      defaultValue={e.minutos}
                      className={pequeno}
                    />
                  </label>
                  <label className="flex items-center gap-2 pb-2 text-sm">
                    <input type="checkbox" name="activo" defaultChecked={e.activo} /> Activo
                  </label>
                  <button type="submit" className={botonSecundario}>
                    Guardar
                  </button>
                </form>
              </li>
            ),
          )}
        </ul>
      </div>
    </main>
  );
}
