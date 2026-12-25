"use client";

import { useActionState } from "react";
import { boton, campo } from "@/lib/estilos";
import { pedirRecuperacion } from "../acciones";

export function FormularioRecuperar() {
  const [estado, accion, pendiente] = useActionState(pedirRecuperacion, undefined);
  if (estado?.listo) {
    return (
      <p role="status">
        Si ese correo tiene una cuenta, te enviamos un enlace para elegir una contraseña nueva.
        Revisa también la carpeta de spam.
      </p>
    );
  }
  return (
    <form action={accion} className="flex flex-col gap-3">
      <label className="text-sm text-muted-foreground" htmlFor="correo">
        Tu correo de acceso
      </label>
      <input
        id="correo"
        name="correo"
        type="email"
        autoComplete="username"
        required
        className={campo}
      />
      {estado?.error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {estado.error}
        </p>
      )}
      <button type="submit" disabled={pendiente} className={`${boton} mt-2`}>
        {pendiente ? "Enviando…" : "Enviar enlace"}
      </button>
    </form>
  );
}
