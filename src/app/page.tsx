// Marcador de la S0. El sitio público (portada, reservas, carnet) llega en la S2;
// el prototipo visual de referencia está en docs/prototipo/.
import Link from "next/link";

export default function Inicio() {
  return (
    <main className="mx-auto flex min-h-svh max-w-[1440px] flex-col justify-center px-5">
      <h1 className="text-[clamp(3rem,7vw,7rem)] leading-[0.92]">Que se ensucie tranquilo.</h1>
      <p className="mt-5 max-w-[40ch] text-lg font-medium text-muted-foreground">
        Peluquería y veterinaria canina en Quito. El sitio está en construcción.
      </p>
      <Link href="/acceso" className="mt-8 w-fit text-sm underline underline-offset-4">
        Acceso del equipo
      </Link>
    </main>
  );
}
