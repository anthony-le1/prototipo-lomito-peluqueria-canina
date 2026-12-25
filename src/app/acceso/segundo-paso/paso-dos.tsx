"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { boton, campo } from "@/lib/estilos";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { segundoPasoListo } from "../acciones";

type Fase = "cargando" | "inscribir" | "verificar";

export function PasoDos() {
  const [fase, setFase] = useState<Fase>("cargando");
  const [factorId, setFactorId] = useState("");
  const [qr, setQr] = useState("");
  const [secreto, setSecreto] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const iniciado = useRef(false);

  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    (async () => {
      const sb = crearClienteNavegador();
      const { data } = await sb.auth.mfa.listFactors();
      const verificado = data?.totp?.[0];
      if (verificado) {
        setFactorId(verificado.id);
        setFase("verificar");
        return;
      }
      // Quita intentos de configuración abandonados antes de crear uno nuevo
      for (const f of data?.all ?? []) {
        if (f.factor_type === "totp" && f.status === "unverified") {
          await sb.auth.mfa.unenroll({ factorId: f.id });
        }
      }
      const { data: nuevo, error: err } = await sb.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Lomito",
      });
      if (err || !nuevo) {
        setError("No se pudo preparar el segundo paso. Recarga la página.");
        return;
      }
      setFactorId(nuevo.id);
      setQr(nuevo.totp.qr_code);
      setSecreto(nuevo.totp.secret);
      setFase("inscribir");
    })();
  }, []);

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const sb = crearClienteNavegador();
    const { error: err } = await sb.auth.mfa.challengeAndVerify({ factorId, code: codigo.trim() });
    if (err) {
      setError("El código no es correcto o venció. Prueba con el siguiente.");
      return;
    }
    empezar(() => segundoPasoListo());
  }

  if (fase === "cargando") {
    return <p className="text-muted-foreground">{error || "Preparando…"}</p>;
  }

  return (
    <form onSubmit={verificar} className="flex flex-col gap-3">
      {fase === "inscribir" && (
        <>
          <p>
            Escanea este código con una aplicación de autenticación (Google Authenticator, Authy,
            Microsoft Authenticator…).
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt="Código QR para configurar el segundo paso"
            className="mx-auto size-48"
          />
          <p className="text-sm text-muted-foreground">
            ¿No puedes escanearlo? Escribe esta clave en la aplicación:{" "}
            <code className="break-all">{secreto}</code>
          </p>
        </>
      )}
      <label className="text-sm text-muted-foreground" htmlFor="codigo">
        Código de 6 dígitos
      </label>
      <input
        id="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        className={campo}
      />
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <button type="submit" disabled={pendiente} className={`${boton} mt-2`}>
        {pendiente ? "Verificando…" : "Verificar"}
      </button>
    </form>
  );
}
