"use client";

import { useActionState } from "react";
import { boton, campo } from "@/lib/estilos";
import { entrar } from "./acciones";

export function FormularioEntrar() {
  const [estado, accion, pendiente] = useActionState(entrar, undefined);
  return (
    <form action={accion} className="flex flex-col gap-3">
      <label className="text-sm text-muted-foreground" htmlFor="correo">
        Correo
      </label>
      <input
        id="correo"
        name="correo"
        type="email"
        autoComplete="username"
        required
        className={campo}
      />
      <label className="text-sm text-muted-foreground" htmlFor="clave">
        Contraseña
      </label>
      <input
        id="clave"
        name="clave"
        type="password"
        autoComplete="current-password"
        required
        className={campo}
      />
      {estado?.error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {estado.error}
        </p>
      )}
      <button type="submit" disabled={pendiente} className={`${boton} mt-2`}>
        {pendiente ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
