"use client";

import { useActionState } from "react";
import { boton, campo } from "@/lib/estilos";
import { crearEnlace, guardarPeso, guardarVacuna, type Estado } from "./acciones";

function Mensaje({ e }: { e: Estado }) {
  if (!e) return null;
  return (
    <>
      {e.error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {e.error}
        </p>
      )}
      {e.ok && (
        <p role="status" className="text-sm font-medium">
          {e.ok}
        </p>
      )}
      {e.enlace && (
        <input
          readOnly
          value={e.enlace}
          aria-label="Enlace del carnet"
          onFocus={(ev) => ev.currentTarget.select()}
          className={campo}
        />
      )}
    </>
  );
}

export function FormVacuna({ mascota }: { mascota: string }) {
  const [e, accion, pendiente] = useActionState(guardarVacuna, undefined);
  return (
    <form action={accion} className="flex flex-col gap-2">
      <input type="hidden" name="mascota" value={mascota} />
      <input
        name="nombre"
        placeholder="Vacuna (p. ej. Rabia)"
        aria-label="Nombre de la vacuna"
        required
        maxLength={80}
        className={campo}
      />
      <label className="text-sm">
        Aplicada el <input type="date" name="aplicada" required className={campo} />
      </label>
      <label className="text-sm">
        Próximo refuerzo (opcional) <input type="date" name="proxima" className={campo} />
      </label>
      <Mensaje e={e} />
      <button disabled={pendiente} className={`${boton} w-fit`}>
        Registrar vacuna
      </button>
    </form>
  );
}

export function FormPeso({ mascota }: { mascota: string }) {
  const [e, accion, pendiente] = useActionState(guardarPeso, undefined);
  return (
    <form action={accion} className="flex flex-col gap-2">
      <input type="hidden" name="mascota" value={mascota} />
      <input
        name="kg"
        type="number"
        step="0.01"
        min="0.1"
        max="149"
        placeholder="Peso en kg"
        aria-label="Peso en kilos"
        required
        className={campo}
      />
      <Mensaje e={e} />
      <button disabled={pendiente} className={`${boton} w-fit`}>
        Registrar peso
      </button>
    </form>
  );
}

export function FormEnlace({ mascota }: { mascota: string }) {
  const [e, accion, pendiente] = useActionState(crearEnlace, undefined);
  return (
    <form action={accion} className="flex flex-col gap-2">
      <input type="hidden" name="mascota" value={mascota} />
      <label className="text-sm">
        Vigencia en días{" "}
        <input name="dias" type="number" min="1" max="90" defaultValue={30} className={campo} />
      </label>
      <Mensaje e={e} />
      <button disabled={pendiente} className={`${boton} w-fit`}>
        Crear enlace del carnet
      </button>
    </form>
  );
}
