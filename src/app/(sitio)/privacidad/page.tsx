import { leerNegocio } from "@/lib/publico/datos";

export const metadata = { title: "Aviso de privacidad · Lomito" };

export default async function Privacidad() {
  const negocio = await leerNegocio();
  return (
    <main className="mx-auto w-[min(70ch,100%-40px)] pb-10">
      <h1 className="pb-6 pt-2 text-[clamp(2.3rem,4.4vw,3.6rem)]">Aviso de privacidad</h1>
      <p className="mb-6 rounded-2xl bg-durazno-claro p-4 text-sm font-medium">
        Borrador de demostración. Un abogado debe revisarlo antes de usar datos reales.
      </p>
      <div className="flex flex-col gap-4 leading-relaxed">
        <p>
          <b>Quién usa tus datos.</b> {negocio?.nombre ?? "La peluquería"} es la responsable. Su
          dirección y su WhatsApp están al pie de la página.
        </p>
        <p>
          <b>Qué datos pedimos.</b> Tu nombre, tu celular y, si quieres, tu correo; y el nombre, la
          raza y el tamaño de tu mascota. No pedimos nada más.
        </p>
        <p>
          <b>Para qué.</b> Para agendar y atender el turno. Si lo marcas, también para avisarte por
          WhatsApp cuando tu mascota esté lista. No usamos tus datos para promociones.
        </p>
        <p>
          <b>Cuánto tiempo.</b> Mientras seas cliente; si pasan 24 meses sin actividad, los datos se
          anonimizan. Las conversaciones de WhatsApp se guardan 12 meses.
        </p>
        <p>
          <b>Tus derechos.</b> Puedes pedir acceso, corrección, eliminación u oposición, y retirar
          un permiso cuando quieras, escribiéndonos por WhatsApp. Respondemos en pocos días. También
          puedes reclamar ante la Superintendencia de Protección de Datos Personales.
        </p>
        <p>
          <b>Quién más participa.</b> Para funcionar usamos proveedores de alojamiento, base de
          datos, correo y mensajería que tratan los datos solo por encargo nuestro.
        </p>
      </div>
    </main>
  );
}
