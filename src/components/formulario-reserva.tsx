"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { boton, campo } from "@/lib/estilos";
import {
  calcular,
  dinero,
  duracion,
  TAMANOS,
  type ExtraWeb,
  type ServicioWeb,
  type Tamano,
} from "@/lib/precio";
import {
  fechaLarga,
  horaLocal,
  hoyEc,
  type AccionReservar,
  type AccionTurnos,
} from "@/lib/agenda/tipos";

type Props = {
  servicios: ServicioWeb[];
  extras: ExtraWeb[];
  inicial?: { servicio?: string; tamano?: string; extras?: string[] };
  consultar: AccionTurnos;
  reservar: AccionReservar;
  modo: "web" | "panel";
};

const ficha =
  "flex min-h-10 cursor-pointer items-center rounded-full border border-input px-4 text-[0.95rem] font-medium has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2";

export function FormularioReserva({
  servicios,
  extras,
  inicial,
  consultar,
  reservar,
  modo,
}: Props) {
  const [servicioId, setServicioId] = useState(
    servicios.find((s) => s.id === inicial?.servicio)?.id ?? servicios[0]?.id ?? "",
  );
  const servicio = servicios.find((s) => s.id === servicioId);
  const conTamano = servicio ? servicio.tipo !== "consulta" : false;
  const [tamano, setTamano] = useState<Tamano>(
    TAMANOS.some((t) => t.valor === inicial?.tamano) ? (inicial!.tamano as Tamano) : "pequeno",
  );
  const [marcados, setMarcados] = useState<string[]>(
    inicial?.extras?.filter((e) => extras.some((x) => x.id === e)) ?? [],
  );
  const [fecha, setFecha] = useState(hoyEc(1));
  const [resultado, setResultado] = useState<{ clave: string; turnos: string[] }>({
    clave: "",
    turnos: [],
  });
  const [inicio, setInicio] = useState("");
  const [estado, accion, pendiente] = useActionState(reservar, undefined);

  const tamanoReal: Tamano | null = conTamano ? tamano : null;
  const extrasElegidos = extras.filter((e) => marcados.includes(e.id));
  const calculo = servicio ? calcular(servicio, tamano, extrasElegidos) : null;

  // Los turnos valen solo para la combinación elegida; si cambia, se vuelve a consultar
  const clave = `${servicioId}|${tamanoReal}|${marcados.join(",")}|${fecha}`;
  const cargando = resultado.clave !== clave;
  const turnos = cargando ? [] : resultado.turnos;
  const inicioElegido = turnos.includes(inicio) ? inicio : "";

  useEffect(() => {
    if (!servicioId) return;
    let vigente = true;
    consultar({ servicio: servicioId, tamano: tamanoReal, extras: marcados, fecha }).then((r) => {
      if (vigente) setResultado({ clave, turnos: r.turnos });
    });
    return () => {
      vigente = false;
    };
  }, [clave, servicioId, tamanoReal, marcados, fecha, consultar]);

  if (estado?.ok) {
    return (
      <div className="flex flex-col gap-3 rounded-[var(--radius)] bg-secondary p-6" role="status">
        <h2 className="text-3xl">{estado.ok.mascota} tiene turno</h2>
        <p className="capitalize">
          {fechaLarga(estado.ok.inicio)}, {horaLocal(estado.ok.inicio)} · {dinero(estado.ok.total)}
        </p>
        <p>
          {modo === "web"
            ? "Recibimos tu reserva. El equipo la confirmará y te escribirá si hace falta."
            : "La cita quedó confirmada en la agenda."}
        </p>
        <Link href={modo === "web" ? "/" : "/panel/agenda"} className={`${boton} w-fit`}>
          {modo === "web" ? "Volver al inicio" : "Volver a la agenda"}
        </Link>
      </div>
    );
  }

  return (
    <form action={accion} className="grid gap-3 lg:grid-cols-2">
      <div className="flex flex-col gap-5 rounded-[var(--radius)] bg-secondary p-6">
        <h2 className="text-2xl">Reserva su turno</h2>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1.5 text-sm text-muted-foreground">Servicio</legend>
          {servicios.map((s) => (
            <label key={s.id} className={ficha}>
              <input
                type="radio"
                name="servicio"
                value={s.id}
                className="sr-only"
                checked={s.id === servicioId}
                onChange={() => setServicioId(s.id)}
              />
              {s.nombre}
            </label>
          ))}
        </fieldset>
        {conTamano && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-1.5 text-sm text-muted-foreground">Tamaño</legend>
            {TAMANOS.map((t) => (
              <label key={t.valor} className={ficha}>
                <input
                  type="radio"
                  name="tamano"
                  value={t.valor}
                  className="sr-only"
                  checked={tamano === t.valor}
                  onChange={() => setTamano(t.valor)}
                />
                {t.etiqueta}
              </label>
            ))}
          </fieldset>
        )}
        {conTamano && extras.length > 0 && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-1.5 text-sm text-muted-foreground">Extras</legend>
            {extras.map((e) => (
              <label key={e.id} className={ficha}>
                <input
                  type="checkbox"
                  name="extras"
                  value={e.id}
                  className="sr-only"
                  checked={marcados.includes(e.id)}
                  onChange={(ev) =>
                    setMarcados((m) =>
                      ev.target.checked ? [...m, e.id] : m.filter((x) => x !== e.id),
                    )
                  }
                />
                {e.nombre} +{dinero(Number(e.precio))}
              </label>
            ))}
          </fieldset>
        )}
        <div>
          <label htmlFor="fecha" className="mb-1.5 block text-sm text-muted-foreground">
            Día
          </label>
          <input
            id="fecha"
            type="date"
            value={fecha}
            min={hoyEc(0)}
            max={hoyEc(60)}
            onChange={(e) => setFecha(e.target.value)}
            className={`${campo} max-w-60`}
          />
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm text-muted-foreground">Hora</legend>
          {cargando ? (
            <p className="text-sm text-muted-foreground">Buscando turnos…</p>
          ) : turnos.length === 0 ? (
            <p className="text-sm font-medium">No hay turnos ese día. Prueba con otra fecha.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {turnos.map((t) => (
                <label key={t} className={ficha}>
                  <input
                    type="radio"
                    name="inicio"
                    value={t}
                    required
                    className="sr-only"
                    checked={inicioElegido === t}
                    onChange={() => setInicio(t)}
                  />
                  {horaLocal(t)}
                </label>
              ))}
            </div>
          )}
        </fieldset>
        {calculo && (
          <div className="mt-auto flex flex-wrap items-baseline gap-x-4" aria-live="polite">
            <p className="font-heading text-5xl tracking-tight">{dinero(calculo.precio)}</p>
            <small className="text-muted-foreground">Dura {duracion(calculo.minutos)}</small>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-[var(--radius)] bg-card p-6">
        <h2 className="text-2xl">
          {modo === "web" ? "Tus datos" : "Datos del dueño y la mascota"}
        </h2>
        <input
          name="mascota"
          placeholder="Nombre de la mascota"
          aria-label="Nombre de la mascota"
          required
          maxLength={60}
          autoComplete="off"
          className={campo}
        />
        <input
          name="raza"
          placeholder="Raza (opcional)"
          aria-label="Raza"
          maxLength={60}
          autoComplete="off"
          className={campo}
        />
        <input
          name="nombre"
          placeholder="Tu nombre"
          aria-label="Nombre del dueño"
          required
          maxLength={120}
          autoComplete="name"
          className={campo}
        />
        <input
          name="celular"
          type="tel"
          inputMode="tel"
          placeholder="Celular (para avisarte)"
          aria-label="Celular"
          required
          maxLength={20}
          autoComplete="tel"
          className={campo}
        />
        <input
          name="correo"
          type="email"
          placeholder="Correo (opcional)"
          aria-label="Correo"
          maxLength={254}
          autoComplete="email"
          className={campo}
        />
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="privacidad" required className="mt-1 size-4" />
          <span>
            {modo === "web" ? "He leído el " : "El dueño aceptó el "}
            <Link href="/privacidad" target="_blank" className="underline underline-offset-2">
              aviso de privacidad
            </Link>{" "}
            y acepto que usen mis datos para gestionar esta reserva.
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="avisos" className="mt-1 size-4" />
          <span>Quiero recibir avisos por WhatsApp cuando mi mascota esté lista (opcional).</span>
        </label>
        {estado?.error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {estado.error}
          </p>
        )}
        <button type="submit" disabled={pendiente || !inicioElegido} className={`${boton} mt-auto`}>
          {pendiente ? "Reservando…" : inicioElegido ? "Reservar" : "Elige una hora"}
        </button>
      </div>
    </form>
  );
}
