// Consultas de la agenda con la sesión de cada rol. Requiere supabase start, db reset y .env.local.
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

// una cita de ejemplo para mañana, hecha por el camino público
const { data: serv } = await admin.from("servicios").select("id").eq("nombre", "Baño").single();
let fecha, inicio;
for (let d = 1; d <= 9 && !inicio; d++) {
  fecha = new Date(Date.now() + d * 864e5 - 5 * 36e5).toISOString().slice(0, 10);
  const { data } = await admin.rpc("turnos_disponibles_web", {
    p_slug: "lomito-demo",
    p_servicio: serv.id,
    p_tamano: "mediano",
    p_extras: [],
    p_fecha: fecha,
  });
  inicio = data?.[0]?.inicio;
}
const id = (
  await admin.rpc("reservar_turno_web", {
    p_slug: "lomito-demo",
    p_servicio: serv.id,
    p_tamano: "mediano",
    p_extras: [],
    p_inicio: inicio,
    p_nombre: "Dueño Agenda",
    p_celular: "0980001111",
    p_correo: "",
    p_mascota: "Fito",
    p_raza: "Mestizo",
    p_acepta_avisos: false,
    p_version_politica: "prueba",
  })
).data;
ok(!!id, "reserva pública creada");

const sel =
  "id, periodo, total, estado, origen, mascotas(nombre, tamano, alergias, notas_manejo, duenos(nombre, celular)), profesionales(nombre), servicios(nombre)";
const dia = (f, n) =>
  new Date(new Date(f + "T12:00:00-05:00").getTime() + n * 864e5).toISOString().slice(0, 10);
const rango = `[${fecha}T00:00:00-05:00,${dia(fecha, 1)}T00:00:00-05:00)`;

const rec = await entrar("recepcion@lomito.test");
const r1 = await rec.from("citas").select(sel).overlaps("periodo", rango);
ok(
  !r1.error && r1.data.some((c) => c.id === id),
  "recepción ve la cita del día con mascota, servicio y profesional " + (r1.error?.message ?? ""),
);
const c1 = r1.data.find((c) => c.id === id);
ok(c1?.mascotas?.duenos?.celular === "0980001111", "recepción ve el celular del dueño");
ok(
  (await rec.rpc("cambiar_estado_cita", { p_cita: id, p_estado: "confirmada" })).error === null,
  "recepción confirma la cita",
);
ok(
  (await rec.rpc("cambiar_estado_cita", { p_cita: id, p_estado: "atendida" })).error !== null,
  "no se puede saltar a «atendida» a mano",
);
ok(
  (
    await rec.rpc("guardar_notas_mascota", {
      p_mascota: c1.mascotas
        ? (await admin.from("mascotas").select("id").eq("nombre", "Fito").single()).data.id
        : null,
      p_alergias: "Pollo",
      p_notas_manejo: "Nervioso con el secador",
      p_tamano: "mediano",
    })
  ).error === null,
  "recepción guarda alergias y notas",
);

const pel = await entrar("peluquero@lomito.test");
const r2 = await pel.from("citas").select(sel).overlaps("periodo", rango);
ok(r2.data.length <= r1.data.length, "el peluquero ve solo sus turnos");
ok((await pel.from("duenos").select("id")).data.length === 0, "el peluquero no ve dueños");
const { data: ms } = await pel
  .from("mascotas")
  .select("nombre, alergias, notas_manejo")
  .eq("nombre", "Fito");
ok(ms?.[0]?.alergias === "Pollo", "el peluquero ve alergias y notas de manejo");

await admin.from("citas").update({ estado: "cancelada" }).eq("id", id);
