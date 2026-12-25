"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hashAcceso, ipDe } from "@/lib/acceso/hash";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Estado = { error?: string } | undefined;

const esquemaEntrar = z.object({
  correo: z.string().trim().email().max(254),
  clave: z.string().min(1).max(200),
});

export async function entrar(_: Estado, datos: FormData): Promise<Estado> {
  const parsed = esquemaEntrar.safeParse({
    correo: datos.get("correo"),
    clave: datos.get("clave"),
  });
  if (!parsed.success) return { error: "Escribe tu correo y tu contraseña." };
  const { correo, clave } = parsed.data;

  const hash = hashAcceso(correo);
  const ip = ipDe((await headers()).get("x-forwarded-for"));
  const admin = crearClienteAdmin();

  const { data: bloqueado } = await admin.rpc("acceso_bloqueado", { p_clave_hash: hash });
  if (bloqueado) return { error: "Demasiados intentos. Espera 15 minutos e inténtalo de nuevo." };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: clave });
  await admin.rpc("registrar_intento_acceso", {
    p_clave_hash: hash,
    p_ip: ip,
    p_exitoso: !error,
  });
  // Mismo mensaje para correo inexistente y contraseña errónea
  if (error) return { error: "Correo o contraseña incorrectos." };

  const { data: perfiles } = await supabase.rpc("mi_perfil");
  const perfil = perfiles?.[0];
  if (!perfil?.activo) {
    await supabase.auth.signOut();
    return { error: "Tu cuenta no tiene acceso. Habla con gerencia." };
  }

  // Gerencia deja su evento al completar el segundo paso
  if (perfil.rol === "gerencia") redirect("/acceso/segundo-paso");
  await supabase.rpc("registrar_evento_sesion", { p_accion: "login" });
  redirect("/panel");
}

export async function salir() {
  const supabase = await crearClienteServidor();
  await supabase.rpc("registrar_evento_sesion", { p_accion: "logout" });
  await supabase.auth.signOut();
  redirect("/acceso");
}

/** Se llama cuando el navegador ya verificó el código del segundo paso. */
export async function segundoPasoListo() {
  const supabase = await crearClienteServidor();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") redirect("/acceso/segundo-paso");
  await supabase.rpc("registrar_evento_sesion", { p_accion: "mfa_verificado" });
  redirect("/panel");
}

const esquemaClave = z
  .object({ clave: z.string().min(10).max(200), repetir: z.string() })
  .refine((d) => /[a-z]/.test(d.clave) && /[A-Z]/.test(d.clave) && /\d/.test(d.clave), {
    message: "mayúscula, minúscula y número",
  })
  .refine((d) => d.clave === d.repetir, { message: "distintas" });

export async function establecerClave(_: Estado, datos: FormData): Promise<Estado> {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/acceso");

  const parsed = esquemaClave.safeParse({
    clave: datos.get("clave"),
    repetir: datos.get("repetir"),
  });
  if (!parsed.success) {
    return {
      error: "Usa al menos 10 caracteres, con mayúscula, minúscula y número, y repítela igual.",
    };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.clave });
  if (error) return { error: "No se pudo guardar la contraseña. Prueba con otra." };
  redirect("/panel");
}

const esquemaRecuperar = z.object({ correo: z.string().trim().email().max(254) });

/** Siempre responde igual, exista o no el correo, para no revelar quién tiene cuenta. */
export async function pedirRecuperacion(
  _: { error?: string; listo?: boolean } | undefined,
  datos: FormData,
): Promise<{ error?: string; listo?: boolean }> {
  const parsed = esquemaRecuperar.safeParse({ correo: datos.get("correo") });
  if (!parsed.success) return { error: "Escribe un correo válido." };
  const ip = ipDe((await headers()).get("x-forwarded-for")) ?? "sin-ip";
  const admin = crearClienteAdmin();
  // 3 pedidos por hora por correo y 10 por hora por IP
  const [porCorreo, porIp] = await Promise.all([
    admin.rpc("limitar_peticion", {
      p_clave_hash: hashAcceso(`recuperar:${parsed.data.correo}`),
      p_max: 3,
      p_ventana_seg: 3600,
    }),
    admin.rpc("limitar_peticion", {
      p_clave_hash: hashAcceso(`recuperar-ip:${ip}`),
      p_max: 10,
      p_ventana_seg: 3600,
    }),
  ]);
  if (!porCorreo.data || !porIp.data) return { error: "Demasiados pedidos. Inténtalo más tarde." };
  const supabase = await crearClienteServidor();
  await supabase.auth.resetPasswordForEmail(parsed.data.correo);
  return { listo: true };
}
