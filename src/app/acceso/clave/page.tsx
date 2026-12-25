import { redirect } from "next/navigation";
import { tarjeta } from "@/lib/estilos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { FormularioClave } from "./formulario-clave";

export default async function Clave() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/acceso");

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 px-5">
      <div>
        <h1 className="text-4xl">Elige tu contraseña</h1>
        <p className="mt-2 text-muted-foreground">Es el último paso antes de entrar.</p>
      </div>
      <div className={tarjeta}>
        <FormularioClave />
      </div>
    </main>
  );
}
