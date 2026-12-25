// Flujo del tablero con sesiones reales. Requiere supabase start, db reset y .env.local.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const P = process.cwd();
const { createClient } = createRequire(P + "/package.json")("@supabase/supabase-js");
const env = Object.fromEntries(
  readFileSync(P + "/.env.local", "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const ok = (c, m) => {
  console.log(c ? "OK   " : "FALLA", m);
  if (!c) process.exitCode = 1;
};
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const entrar = async (correo) => {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const r = await c.auth.signInWithPassword({ email: correo, password: "Lomito-Demo-2026" });
  if (r.error) throw r.error;
  return c;
};

const { data: serv } = await admin.from("servicios").select("id").eq("nombre", "Baño").single();
const { data: libres } = await admin.rpc("turnos_disponibles_web", {
  p_slug: "lomito-demo",
  p_servicio: serv.id,
  p_tamano: "pequeno",
  p_extras: [],
  p_fecha: new Date(Date.now() + 864e5 - 5 * 36e5).toISOString().slice(0, 10),
});
const cita = (
  await admin.rpc("reservar_turno_web", {
    p_slug: "lomito-demo",
    p_servicio: serv.id,
    p_tamano: "pequeno",
    p_extras: [],
    p_inicio: libres[0].inicio,
    p_nombre: "Dueña Tablero",
    p_celular: "0970001234",
    p_correo: "",
    p_mascota: "Nube",
    p_raza: "",
    p_acepta_avisos: true,
    p_version_politica: "prueba",
  })
).data;
ok(!!cita, "reserva con permiso de avisos");

const rec = await entrar("recepcion@lomito.test");
await rec.rpc("cambiar_estado_cita", { p_cita: cita, p_estado: "confirmada" });
const visita = (await rec.rpc("iniciar_visita", { p_cita: cita })).data;
ok(!!visita, "recepción recibe a la mascota");
const prof = (
  await admin
    .from("citas")
    .select("profesional_id, profesionales(nombre, perfil_id)")
    .eq("id", cita)
    .single()
).data;
const perfil = prof.profesionales.perfil_id;
ok(
  (await rec.rpc("avanzar_visita", { p_visita: visita, p_estado: "lista" })).error !== null,
  "no se salta de espera a lista",
);

if (perfil) {
  const pel = await entrar("peluquero@lomito.test");
  ok(
    (await pel.rpc("avanzar_visita", { p_visita: visita, p_estado: "en_proceso" })).error === null,
    "el peluquero asignado empieza",
  );
  ok(
    (await pel.rpc("avanzar_visita", { p_visita: visita, p_estado: "lista" })).error === null,
    "y la deja lista",
  );
} else {
  console.log("(la cita cayó en un profesional sin usuario; avanza recepción)");
  await rec.rpc("avanzar_visita", { p_visita: visita, p_estado: "en_proceso" });
  await rec.rpc("avanzar_visita", { p_visita: visita, p_estado: "lista" });
}
const av = (await rec.rpc("avisos_pendientes")).data;
ok(
  av.some((a) => a.mascota === "Nube" && a.celular === "0970001234"),
  "aparece el aviso pendiente con el celular",
);
ok(
  (
    await rec.rpc("marcar_aviso_enviado", {
      p_aviso: av.find((a) => a.mascota === "Nube").aviso_id,
    })
  ).error === null,
  "se marca enviado",
);
ok(
  (await rec.rpc("avanzar_visita", { p_visita: visita, p_estado: "entregada" })).error === null,
  "recepción entrega",
);
const { data: ev } = await rec
  .from("visita_eventos")
  .select("estado")
  .eq("visita_id", visita)
  .order("creado_en");
ok(
  ev.map((e) => e.estado).join(",") === "espera,en_proceso,lista,entregada",
  "quedó el historial completo de eventos",
);
const pel2 = await entrar("peluquero@lomito.test");
ok((await pel2.rpc("avisos_pendientes")).error !== null, "el peluquero no puede pedir los avisos");
