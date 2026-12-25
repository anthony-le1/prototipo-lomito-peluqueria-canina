"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  calcular,
  dinero,
  duracion,
  TAMANOS,
  type ExtraWeb,
  type ServicioWeb,
  type Tamano,
} from "@/lib/precio";

export function Calculadora({ cortes, extras }: { cortes: ServicioWeb[]; extras: ExtraWeb[] }) {
  const [corteId, setCorteId] = useState(cortes[0]?.id);
  const [tamano, setTamano] = useState<Tamano>("pequeno");
  const [marcados, setMarcados] = useState<string[]>([]);
  const corte = cortes.find((c) => c.id === corteId) ?? cortes[0];
  if (!corte) return <p>Aún no hay cortes publicados.</p>;
  const { precio, minutos } = calcular(
    corte,
    tamano,
    extras.filter((e) => marcados.includes(e.id)),
  );

  const ficha =
    "flex min-h-10 cursor-pointer items-center rounded-full border border-input px-4 text-[0.95rem] font-medium has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2";

  return (
    <div className="grid gap-3 lg:grid-cols-[repeat(3,1fr)_1.25fr]">
      {cortes.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={c.id === corte.id}
          onClick={() => setCorteId(c.id)}
          className="group relative min-h-[300px] overflow-hidden rounded-[var(--radius)] bg-muted text-left text-white lg:min-h-[460px]"
        >
          {c.imagen && (
            <Image
              src={`/img/${c.imagen}.webp`}
              alt=""
              fill
              sizes="(min-width:1024px) 22vw, 50vw"
              className="object-cover transition-transform duration-1000 group-hover:scale-105"
            />
          )}
          <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
          <span
            aria-hidden
            className={`absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-white text-primary transition ${c.id === corte.id ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
          >
            ✓
          </span>
          <span className="absolute inset-x-5 bottom-4">
            <b className="block font-heading text-2xl">{c.nombre}</b>
            <span className="text-[0.95rem]">{c.descripcion}</span>
          </span>
        </button>
      ))}
      <div className="flex flex-col gap-4 rounded-[var(--radius)] bg-secondary p-6">
        <h2 className="text-2xl">{corte.nombre}</h2>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1.5 text-sm text-muted-foreground">Tamaño</legend>
          {TAMANOS.map((t) => (
            <label key={t.valor} className={ficha}>
              <input
                type="radio"
                name="tamano"
                className="sr-only"
                checked={tamano === t.valor}
                onChange={() => setTamano(t.valor)}
              />
              {t.etiqueta}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1.5 text-sm text-muted-foreground">Extras</legend>
          {extras.map((e) => (
            <label key={e.id} className={ficha}>
              <input
                type="checkbox"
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
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className="font-heading text-5xl tracking-tight" aria-live="polite">
            {dinero(precio)}
          </p>
          <small className="text-muted-foreground">Listo en {duracion(minutos)}</small>
        </div>
        <Link
          href={`/reservar?servicio=${corte.id}&tamano=${tamano}${marcados.map((m) => `&extra=${m}`).join("")}`}
          className="inline-flex h-13 items-center justify-center rounded-full bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-azul-cursor"
        >
          Reservar este corte
        </Link>
      </div>
    </div>
  );
}
