import Image from "next/image";
import Link from "next/link";
import { desde, dinero, duracion } from "@/lib/precio";
import { leerHorario, leerNegocio, leerServicios } from "@/lib/publico/datos";
import { resumenHorario } from "@/lib/horario";

export default async function Inicio() {
  const [negocio, servicios, horario] = await Promise.all([
    leerNegocio(),
    leerServicios(),
    leerHorario(),
  ]);
  const principales = servicios.filter((s) => !s.imagen);
  const wa = `https://wa.me/${negocio?.whatsapp ?? ""}?text=${encodeURIComponent("Es una emergencia")}`;

  return (
    <main>
      {/* Portada: Tobi a la izquierda sobre un círculo celeste y el texto a la derecha */}
      <section
        className="relative -mt-[72px] min-h-[640px] overflow-hidden bg-crema lg:h-[min(100svh,980px)]"
        aria-labelledby="titulo"
      >
        <i
          aria-hidden
          className="absolute -left-[14vw] -bottom-[12%] size-[128vw] rounded-full bg-celeste lg:-left-[6vw] lg:-bottom-[30%] lg:size-[min(62vw,980px)]"
        />
        <i
          aria-hidden
          className="absolute -right-[22vw] -top-[8%] size-[56vw] rounded-full bg-durazno-claro lg:-right-[9vw] lg:-top-[24%] lg:size-[30vw]"
        />
        <i
          aria-hidden
          className="absolute -bottom-[14%] right-[13vw] hidden size-[20vw] rounded-full bg-secondary lg:block"
        />
        <div className="relative z-10 mx-auto flex h-full w-[min(1440px,100%-40px)] flex-col justify-start gap-8 pt-28 lg:flex-row-reverse lg:items-center lg:justify-start lg:pt-0">
          <div className="lg:w-[min(42vw,620px)]">
            <h1 id="titulo" className="text-[clamp(2.75rem,7vw,7rem)] leading-[0.92]">
              Que se ensucie tranquilo.
            </h1>
            <p className="mb-7 mt-5 max-w-[40ch] text-[clamp(1.05rem,1.35vw,1.3rem)] font-medium">
              Peluquería y veterinaria canina en Quito.
            </p>
            <div className="flex flex-wrap gap-2">
              {principales.map((s) => (
                <Link
                  key={s.id}
                  href={`/reservar?servicio=${s.id}`}
                  className="flex min-h-12 items-center gap-2.5 rounded-full bg-primary px-6 font-semibold text-primary-foreground transition hover:-translate-y-0.5 hover:bg-azul-cursor"
                >
                  {s.nombre}
                  <small className="hidden text-[0.9rem] font-medium opacity-80 sm:inline">
                    {s.tipo === "consulta"
                      ? dinero(Number(s.precio_base))
                      : `desde ${dinero(desde(s))}`}
                  </small>
                </Link>
              ))}
            </div>
          </div>
        </div>
        <Image
          src="/img/tobi.webp"
          alt="Tobi, un corgi sonriente"
          width={1191}
          height={1231}
          priority
          className="absolute bottom-0 left-1/2 z-[1] h-auto w-[min(112vw,58svh)] -translate-x-1/2 lg:left-[max(-1vw,calc(50vw-780px))] lg:h-[min(92%,57vw)] lg:w-auto lg:translate-x-0"
        />
        <Image
          src="/img/espuma.webp"
          alt=""
          width={1600}
          height={300}
          aria-hidden
          className="pointer-events-none absolute -bottom-8 left-0 z-[2] h-[clamp(100px,18svh,170px)] w-full object-cover object-top"
        />
      </section>

      {/* Servicios y precios, directo de la base */}
      <section
        className="mx-auto mt-3 grid w-[min(1440px,100%-40px)] gap-3 md:grid-cols-3"
        aria-labelledby="precios"
      >
        <h2 id="precios" className="sr-only">
          Servicios y precios
        </h2>
        {principales.map((s, i) => (
          <article
            key={s.id}
            className={`flex flex-col gap-2 rounded-[var(--radius)] p-6 ${i === 0 ? "bg-secondary" : i === 1 ? "bg-celeste" : "bg-primary text-primary-foreground"}`}
          >
            <h3 className="text-3xl">{s.nombre}</h3>
            <p className="opacity-80">{s.descripcion}</p>
            <p className="mt-auto pt-6 font-heading text-5xl tracking-tight">
              {s.tipo === "consulta" ? (
                dinero(Number(s.precio_base))
              ) : (
                <>
                  <small className="text-base font-medium">desde </small>
                  {dinero(desde(s))}
                </>
              )}
            </p>
            <p className="text-sm opacity-80">
              {duracion(s.duracion_min)} aprox. · el precio sube según el tamaño
            </p>
          </article>
        ))}
      </section>

      <section className="mx-auto mt-3 grid w-[min(1440px,100%-40px)] gap-3 md:grid-cols-[1.4fr_1fr_1fr]">
        <Link
          href="/peluqueria"
          className="relative min-h-60 overflow-hidden rounded-[var(--radius)] bg-muted text-white"
        >
          <Image
            src="/img/toalla.webp"
            alt=""
            fill
            sizes="(min-width:768px) 40vw, 100vw"
            className="object-cover object-[60%_18%]"
          />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-5 pt-16 font-heading text-2xl">
            Elige su corte →
          </span>
        </Link>
        <div className="rounded-[var(--radius)] bg-card p-6">
          <h3 className="mb-2 text-2xl">Horario</h3>
          {resumenHorario(horario).map((l) => (
            <p key={l}>{l}</p>
          ))}
          <p className="mt-3 text-sm text-muted-foreground">{negocio?.direccion}</p>
        </div>
        <a
          href={wa}
          target="_blank"
          rel="noopener"
          className="flex flex-col justify-between rounded-[var(--radius)] bg-celeste p-6 transition-colors hover:bg-[#bee0ef]"
        >
          <span className="font-heading text-2xl leading-tight">
            Urgencias
            <br />
            24 horas
          </span>
          <span className="text-sm font-medium">
            Escríbenos por WhatsApp. Si es grave, ven ahora mismo.
          </span>
        </a>
      </section>
    </main>
  );
}
