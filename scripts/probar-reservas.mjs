// Carrera real: reservas simultáneas por el mismo turno contra Supabase local.
// Con 2 peluqueros deben entrar exactamente 2. Requiere supabase start, db reset y .env.local.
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
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const ok = (c, m) => {
  console.log(c ? "OK   " : "FALLA", m);
  if (!c) process.exitCode = 1;
};

const { data: serv } = await admin.from("servicios").select("id").eq("nombre", "Baño").single();
let inicio = null,
  fecha = null;
for (let d = 1; d <= 9 && !inicio; d++) {
  const f = new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
  const { data } = await admin.rpc("turnos_disponibles_web", {
    p_slug: "lomito-demo",
    p_servicio: serv.id,
    p_tamano: "pequeno",
    p_extras: [],
    p_fecha: f,
  });
  if (data?.length) {
    inicio = data[0].inicio;
    fecha = f;
  }
}
ok(!!inicio, `hay un turno libre (${fecha})`);

const N = 8;
const res = await Promise.all(
  Array.from({ length: N }, (_, i) =>
    admin.rpc("reservar_turno_web", {
      p_slug: "lomito-demo",
      p_servicio: serv.id,
      p_tamano: "pequeno",
      p_extras: [],
      p_inicio: inicio,
      p_nombre: `Prueba ${i}`,
      p_celular: `09900000${10 + i}`,
      p_correo: null,
      p_mascota: `Perro${i}`,
      p_raza: null,
      p_acepta_avisos: false,
      p_version_politica: "prueba",
    }),
  ),
);
const entraron = res.filter((r) => !r.error);
const rechazadas = res.filter((r) => r.error);
ok(entraron.length === 2, `entraron ${entraron.length} de ${N} (esperado: 2, uno por peluquero)`);
ok(
  rechazadas.every((r) => r.error.code === "LT001"),
  "las demás recibieron «turno ocupado», sin errores inesperados",
);
const { data: citas } = await admin
  .from("citas")
  .select("profesional_id")
  .in(
    "id",
    entraron.map((r) => r.data),
  );
ok(
  new Set(citas.map((c) => c.profesional_id)).size === 2,
  "cada cita quedó con un profesional distinto",
);

// limpieza: cancela las citas de la prueba
await admin
  .from("citas")
  .update({ estado: "cancelada" })
  .in(
    "id",
    entraron.map((r) => r.data),
  );
