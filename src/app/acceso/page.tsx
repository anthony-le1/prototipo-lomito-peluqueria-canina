import Link from "next/link";
import { tarjeta } from "@/lib/estilos";
import { FormularioEntrar } from "./formulario-entrar";

const AVISOS: Record<string, string> = {
  "sin-acceso": "Tu cuenta no tiene acceso. Habla con gerencia.",
  enlace: "El enlace venció o ya se usó. Pide una nueva invitación.",
};

export default async function Acceso(props: PageProps<"/acceso">) {
  const { error } = await props.searchParams;
  const aviso = typeof error === "string" ? AVISOS[error] : undefined;

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 px-5">
      <div>
        <h1 className="text-5xl">Lomito</h1>
        <p className="mt-2 text-muted-foreground">Acceso del equipo</p>
      </div>
      {aviso && (
        <p role="alert" className="rounded-2xl bg-durazno-claro p-4 text-sm font-medium">
          {aviso}
        </p>
      )}
      <div className={tarjeta}>
        <FormularioEntrar />
      </div>
      <Link href="/acceso/recuperar" className="text-sm underline underline-offset-4">
        Olvidé mi contraseña
      </Link>
      <Link href="/" className="text-sm underline underline-offset-4">
        Volver al sitio
      </Link>
    </main>
  );
}
