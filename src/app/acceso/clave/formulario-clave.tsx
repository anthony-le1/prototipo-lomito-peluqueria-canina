"use client";

import { useActionState } from "react";
import { boton, campo } from "@/lib/estilos";
import { establecerClave } from "../acciones";

export function FormularioClave() {
  const [estado, accion, pendiente] = useActionState(establecerClave, undefined);
  return (
    <form action={accion} className="flex flex-col gap-3">
      <label className="text-sm text-muted-foreground" htmlFor="clave">
        Contraseña nueva
      </label>
      <input
        id="clave"
        name="clave"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        className={campo}
      />
      <label className="text-sm text-muted-foreground" htmlFor="repetir">
        Repítela
      </label>
      <input
        id="repetir"
        name="repetir"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        className={campo}
      />
      <p className="text-sm text-muted-foreground">
        Al menos 10 caracteres, con mayúscula, minúscula y número.
      </p>
      {estado?.error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {estado.error}
        </p>
      )}
      <button type="submit" disabled={pendiente} className={`${boton} mt-2`}>
        {pendiente ? "Guardando…" : "Guardar y entrar"}
      </button>
    </form>
  );
}
