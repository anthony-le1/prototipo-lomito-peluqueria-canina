import { botonSecundario, tarjeta } from "@/lib/estilos";
import { requerirRol } from "@/lib/sesion";
import { guardarHorario } from "./acciones";

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export default async function Horario(props: PageProps<"/panel/horario">) {
  const { supabase } = await requerirRol("gerencia");
  const { ok, error } = await props.searchParams;
  const { data } = await supabase.from("horario_atencion").select("dia_semana, abre, cierra");
  const por = new Map(data?.map((h) => [h.dia_semana, h]));

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-4xl">Horario de atención</h1>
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
      <form action={guardarHorario} className={`${tarjeta} flex flex-col gap-3`}>
        {DIAS.map((nombre, dia) => {
          const h = por.get(dia);
          return (
            <div key={dia} className="grid grid-cols-[7rem_1fr_1fr_auto] items-center gap-3">
              <span className="font-medium">{nombre}</span>
              <input
                type="time"
                name={`abre${dia}`}
                defaultValue={h?.abre?.slice(0, 5) ?? ""}
                aria-label={`${nombre}: abre`}
                className="h-10 rounded-full border border-input bg-card px-3"
              />
              <input
                type="time"
                name={`cierra${dia}`}
                defaultValue={h?.cierra?.slice(0, 5) ?? ""}
                aria-label={`${nombre}: cierra`}
                className="h-10 rounded-full border border-input bg-card px-3"
              />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`cerrado${dia}`} defaultChecked={!h?.abre} /> Cerrado
              </label>
            </div>
          );
        })}
        <button type="submit" className={`${botonSecundario} w-fit`}>
          Guardar horario
        </button>
      </form>
    </main>
  );
}
