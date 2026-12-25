import { FormularioReserva } from "@/components/formulario-reserva";
import { leerExtras, leerServicios } from "@/lib/publico/datos";
import { consultarTurnos, reservarWeb } from "./acciones";

export const metadata = { title: "Reservar · Lomito" };

export default async function Reservar(props: PageProps<"/reservar">) {
  const sp = await props.searchParams;
  const [servicios, extras] = await Promise.all([leerServicios(), leerExtras()]);
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

  return (
    <main className="mx-auto w-[min(1440px,100%-40px)] pb-6">
      <h1 className="pb-6 pt-2 text-[clamp(2.3rem,4.4vw,4.2rem)]">Reserva su turno</h1>
      <FormularioReserva
        modo="web"
        servicios={servicios}
        extras={extras}
        consultar={consultarTurnos}
        reservar={reservarWeb}
        inicial={{
          servicio: uno(sp.servicio),
          tamano: uno(sp.tamano),
          extras: ([] as string[]).concat(sp.extra ?? []),
        }}
      />
    </main>
  );
}
