import { tarjeta } from "@/lib/estilos";
import { requerirSesion } from "@/lib/sesion";

export default async function Resumen() {
  const { nombre, rol } = await requerirSesion();
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-4xl">Hola, {nombre.split(" ")[0]}</h1>
      <div className={tarjeta}>
        <p>
          Entraste como <b>{rol}</b>. La agenda, el tablero del día y el carnet llegan en las
          próximas fases.
        </p>
      </div>
    </main>
  );
}
