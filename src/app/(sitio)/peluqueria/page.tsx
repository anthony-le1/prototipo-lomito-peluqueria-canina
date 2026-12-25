import { leerExtras, leerServicios } from "@/lib/publico/datos";
import { Calculadora } from "./calculadora";

export const metadata = { title: "Peluquería · Lomito" };

export default async function Peluqueria() {
  const [servicios, extras] = await Promise.all([leerServicios(), leerExtras()]);
  const cortes = servicios.filter((s) => s.imagen);
  return (
    <main className="mx-auto w-[min(1440px,100%-40px)] pb-6">
      <h1 className="pb-6 pt-2 text-[clamp(2.3rem,4.4vw,4.2rem)]">Elige su corte</h1>
      <Calculadora cortes={cortes} extras={extras} />
    </main>
  );
}
