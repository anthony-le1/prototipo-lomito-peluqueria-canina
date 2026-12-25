import { redirect } from "next/navigation";
import { tarjeta } from "@/lib/estilos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { PasoDos } from "./paso-dos";

export default async function SegundoPaso() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/acceso");

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 px-5">
      <div>
        <h1 className="text-4xl">Segundo paso</h1>
        <p className="mt-2 text-muted-foreground">
          Gerencia entra con un código de tu aplicación de autenticación.
        </p>
      </div>
      <div className={tarjeta}>
        <PasoDos />
      </div>
    </main>
  );
}
