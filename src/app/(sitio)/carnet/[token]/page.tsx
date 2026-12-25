import type { Metadata } from "next";
import { headers } from "next/headers";
import { hashAcceso, ipDe } from "@/lib/acceso/hash";
import { crearClienteAdmin } from "@/lib/supabase/admin";

// El enlace es secreto: no se indexa ni se manda en el encabezado Referer
export const metadata: Metadata = {
  title: "Carnet · Lomito",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Carnet = {
  negocio: string;
  mascota: {
    nombre: string;
    raza: string | null;
    tamano: string;
    nacimiento: string | null;
    alergias: string | null;
  };
  vacunas: { nombre: string; aplicada_en: string; proxima_en: string | null }[];
  pesos: { kg: number; medido_en: string }[];
  vence: string;
};

const fecha = (d: string) =>
  new Date(d + "T12:00:00-05:00").toLocaleDateString("es-EC", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Guayaquil",
  });

async function cargar(token: string): Promise<Carnet | "limite" | null> {
  const ip = ipDe((await headers()).get("x-forwarded-for")) ?? "sin-ip";
  const admin = crearClienteAdmin();
  // Frena quien prueba enlaces al azar: 20 intentos por minuto y por IP
  const { data: libre } = await admin.rpc("limitar_peticion", {
    p_clave_hash: hashAcceso(`carnet:${ip}`),
    p_max: 20,
    p_ventana_seg: 60,
  });
  if (!libre) return "limite";
  const { data } = await admin.rpc("ver_carnet", { p_token: token });
  return (data as Carnet | null) ?? null;
}

export default async function PaginaCarnet(props: PageProps<"/carnet/[token]">) {
  const { token } = await props.params;
  const c = await cargar(token);

  if (c === "limite" || c === null) {
    return (
      <main className="mx-auto w-[min(60ch,100%-40px)] py-10">
        <h1 className="text-4xl">
          {c === "limite" ? "Demasiados intentos" : "Este enlace ya no sirve"}
        </h1>
        <p className="mt-3">
          {c === "limite"
            ? "Espera un minuto y vuelve a abrirlo."
            : "Puede haber vencido o haber sido retirado. Pide uno nuevo a la peluquería por WhatsApp."}
        </p>
      </main>
    );
  }

  const hoy = new Date().toISOString().slice(0, 10);
  const m = c.mascota;
  return (
    <main className="mx-auto w-[min(900px,100%-40px)] pb-10">
      <p className="text-sm text-muted-foreground">{c.negocio}</p>
      <h1 className="pb-4 text-[clamp(2.3rem,5vw,4rem)]">Carnet de {m.nombre}</h1>
      <div className="grid gap-3 md:grid-cols-2">
        <section className="rounded-[var(--radius)] bg-secondary p-6" aria-labelledby="datos">
          <h2 id="datos" className="mb-2 text-2xl">
            Datos
          </h2>
          <p>
            {m.raza ?? "Raza sin registrar"} · {m.tamano}
          </p>
          {m.nacimiento && <p>Nació el {fecha(m.nacimiento)}</p>}
          {m.alergias && <p className="mt-2 font-medium">⚠ Alergias: {m.alergias}</p>}
          <h3 className="mb-1 mt-4 text-xl">Peso</h3>
          {c.pesos.length === 0 ? (
            <p>Sin registros.</p>
          ) : (
            <ul>
              {c.pesos.slice(0, 5).map((p) => (
                <li key={p.medido_en + p.kg}>
                  {p.kg} kg · {fecha(p.medido_en)}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-[var(--radius)] bg-card p-6" aria-labelledby="vacunas">
          <h2 id="vacunas" className="mb-2 text-2xl">
            Vacunas
          </h2>
          {c.vacunas.length === 0 ? (
            <p>Sin vacunas registradas.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {c.vacunas.map((v) => (
                <li key={v.nombre + v.aplicada_en}>
                  <b>{v.nombre}</b> · {fecha(v.aplicada_en)}
                  {v.proxima_en && (
                    <span
                      className={`block text-sm ${v.proxima_en < hoy ? "font-semibold text-destructive" : "text-muted-foreground"}`}
                    >
                      {v.proxima_en < hoy ? "Refuerzo vencido: " : "Próximo refuerzo: "}
                      {fecha(v.proxima_en)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Este enlace es personal; no lo compartas. Vence el{" "}
        {new Date(c.vence).toLocaleDateString("es-EC", {
          day: "numeric",
          month: "long",
          timeZone: "America/Guayaquil",
        })}
        .
      </p>
    </main>
  );
}
