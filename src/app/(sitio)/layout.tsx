import Link from "next/link";
import { leerHorario, leerNegocio } from "@/lib/publico/datos";
import { resumenHorario } from "@/lib/horario";

const Logo = () => (
  <svg viewBox="0 0 30 26" aria-hidden="true" className="h-6 w-7 fill-primary">
    <path d="M8 4.500C9.800 2.700 12.200 2 15 2s5.200.7 7 2.500c2.700-1.300 5.600.6 6.300 4 .8 3.700.3 8.300-1.800 9.400-1 .5-2-.1-2.700-1.200C22.700 21.500 19.300 25 15 25s-7.700-3.500-8.800-8.300c-.7 1.100-1.700 1.700-2.700 1.200C1.400 16.800.9 12.200 1.700 8.500c.7-3.400 3.600-5.300 6.300-4z" />
    <circle cx="11" cy="11.500" r="1.500" fill="#fff" />
    <circle cx="19" cy="11.500" r="1.500" fill="#fff" />
    <path
      d="M12.300 16.200c0-1.200 1.300-1.700 2.700-1.700s2.700.5 2.700 1.700S16.300 18.800 15 18.800s-2.700-1.400-2.700-2.600z"
      fill="#fff"
    />
  </svg>
);

export default async function SitioLayout({ children }: LayoutProps<"/">) {
  const [negocio, horario] = await Promise.all([leerNegocio(), leerHorario()]);
  const wa = `https://wa.me/${negocio?.whatsapp ?? ""}?text=${encodeURIComponent("Hola, quisiera más información.")}`;

  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Saltar al contenido
      </a>
      <header className="relative z-10 mx-auto flex h-[72px] w-[min(1440px,100%-40px)] items-center gap-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-heading text-2xl font-black"
          aria-label="Lomito, ir al inicio"
        >
          <Logo />
          {negocio?.nombre.split(" ")[0] ?? "Lomito"}
        </Link>
        <nav
          aria-label="Secciones"
          className="ml-auto flex items-center gap-1 text-[0.95rem] font-medium"
        >
          <Link href="/" className="hidden rounded-full px-4 py-2.5 hover:bg-secondary sm:block">
            Inicio
          </Link>
          <Link href="/peluqueria" className="rounded-full px-4 py-2.5 hover:bg-secondary">
            Peluquería
          </Link>
          <Link
            href="/reservar"
            className="rounded-full bg-primary px-5 py-2.5 text-primary-foreground transition-colors hover:bg-azul-cursor"
          >
            Reservar
          </Link>
        </nav>
      </header>
      <div id="contenido" tabIndex={-1} className="outline-none">
        {children}
      </div>
      <footer className="mx-auto mt-6 grid w-[min(1440px,100%-40px)] gap-6 py-10 text-sm text-muted-foreground md:grid-cols-3">
        <div>
          <b className="text-foreground">{negocio?.nombre ?? "Lomito"}</b>
          <p>{negocio?.direccion}</p>
        </div>
        <div>
          <b className="text-foreground">Horario</b>
          {resumenHorario(horario).map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
        <div className="flex flex-col items-start gap-2">
          <a
            href={wa}
            target="_blank"
            rel="noopener"
            className="font-semibold text-foreground underline underline-offset-4"
          >
            Escribir por WhatsApp
          </a>
          <Link href="/acceso" className="underline underline-offset-4">
            Acceso del equipo
          </Link>
          <p>Sitio de demostración con datos ficticios.</p>
        </div>
      </footer>
    </>
  );
}
