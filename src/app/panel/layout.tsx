import Link from "next/link";
import { salir } from "@/app/acceso/acciones";
import { botonSecundario } from "@/lib/estilos";
import { requerirSesion } from "@/lib/sesion";

const ETIQUETA_ROL = {
  recepcion: "Recepción",
  peluquero: "Peluquero",
  veterinario: "Veterinario",
  gerencia: "Gerencia",
} as const;

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const { nombre, rol } = await requerirSesion();

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-10">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Saltar al contenido
      </a>
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
        <Link href="/panel" className="font-heading text-2xl font-black">
          Lomito
        </Link>
        <nav aria-label="Panel" className="flex gap-1 text-sm font-medium">
          <Link href="/panel" className="rounded-full px-4 py-2 hover:bg-secondary">
            Resumen
          </Link>
          <Link href="/panel/tablero" className="rounded-full px-4 py-2 hover:bg-secondary">
            Tablero
          </Link>
          {(rol === "recepcion" || rol === "gerencia") && (
            <Link
              href="/panel/conversaciones"
              className="rounded-full px-4 py-2 hover:bg-secondary"
            >
              Conversaciones
            </Link>
          )}
          <Link href="/panel/agenda" className="rounded-full px-4 py-2 hover:bg-secondary">
            Agenda
          </Link>
          <Link href="/panel/mascotas" className="rounded-full px-4 py-2 hover:bg-secondary">
            Mascotas
          </Link>
          {rol === "gerencia" && (
            <>
              <Link href="/panel/usuarios" className="rounded-full px-4 py-2 hover:bg-secondary">
                Usuarios
              </Link>
              <Link href="/panel/servicios" className="rounded-full px-4 py-2 hover:bg-secondary">
                Servicios
              </Link>
              <Link href="/panel/horario" className="rounded-full px-4 py-2 hover:bg-secondary">
                Horario
              </Link>
              <Link href="/panel/auditoria" className="rounded-full px-4 py-2 hover:bg-secondary">
                Auditoría
              </Link>
            </>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span>
            {nombre} · <span className="text-muted-foreground">{ETIQUETA_ROL[rol]}</span>
          </span>
          <form action={salir}>
            <button type="submit" className={botonSecundario}>
              Salir
            </button>
          </form>
        </div>
      </header>
      <div id="contenido" tabIndex={-1} className="outline-none">
        {children}
      </div>
    </div>
  );
}
