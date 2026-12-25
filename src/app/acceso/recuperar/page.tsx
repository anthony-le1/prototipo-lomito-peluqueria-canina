import Link from "next/link";
import { tarjeta } from "@/lib/estilos";
import { FormularioRecuperar } from "./formulario-recuperar";

export const metadata = { title: "Recuperar acceso · Lomito" };

export default function Recuperar() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 px-5">
      <div>
        <h1 className="text-4xl">Recupera tu acceso</h1>
        <p className="mt-2 text-muted-foreground">Te enviamos un enlace de un solo uso.</p>
      </div>
      <div className={tarjeta}>
        <FormularioRecuperar />
      </div>
      <Link href="/acceso" className="text-sm underline underline-offset-4">
        Volver a entrar
      </Link>
    </main>
  );
}
