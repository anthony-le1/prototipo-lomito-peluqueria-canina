import { tarjeta } from "@/lib/estilos";
import { requerirRol } from "@/lib/sesion";

const ACCIONES: Record<string, string> = {
  login: "Inició sesión",
  logout: "Cerró sesión",
  mfa_verificado: "Completó el segundo paso",
  usuario_invitado: "Invitó a un usuario",
  rol_cambiado: "Cambió un rol",
  usuario_activado: "Activó a un usuario",
  usuario_desactivado: "Desactivó a un usuario",
};

export default async function Auditoria() {
  const { supabase } = await requerirRol("gerencia");
  const [{ data: registros }, { data: perfiles }] = await Promise.all([
    supabase
      .from("auditoria")
      .select("id, usuario_id, accion, detalle, creado_en")
      .order("creado_en", { ascending: false })
      .limit(50),
    supabase.from("perfiles").select("id, nombre"),
  ]);
  const nombres = new Map(perfiles?.map((p) => [p.id, p.nombre]));

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-4xl">Auditoría</h1>
      <div className={tarjeta}>
        <p className="mb-4 text-sm text-muted-foreground">
          Últimos 50 movimientos. Este registro no se puede editar ni borrar.
        </p>
        <ul className="divide-y divide-border">
          {registros?.map((r) => (
            <li key={r.id} className="flex flex-wrap gap-x-4 py-2 text-sm">
              <time dateTime={r.creado_en} className="w-44 text-muted-foreground">
                {new Date(r.creado_en).toLocaleString("es-EC", { timeZone: "America/Guayaquil" })}
              </time>
              <span className="w-40 font-medium">
                {nombres.get(r.usuario_id ?? "") ?? "Sistema"}
              </span>
              <span>{ACCIONES[r.accion] ?? r.accion}</span>
            </li>
          ))}
          {!registros?.length && <li className="py-2 text-sm">Todavía no hay movimientos.</li>}
        </ul>
      </div>
    </main>
  );
}
