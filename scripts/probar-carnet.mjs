// Carnet: crea el enlace con una sesión de recepción y lo abre por HTTP contra la app en marcha
// (npm run build && npm start, puerto 3000). Requiere supabase start, db reset y .env.local.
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
const base = process.env.APP ?? "http://localhost:3000";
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

const { data: m } = await admin.from("mascotas").select("id, nombre").limit(1).single();
const rec = await entrar("recepcion@lomito.test");
const { data: token, error } = await rec.rpc("crear_enlace_carnet", { p_mascota: m.id, p_dias: 7 });
ok(!error && token, "recepción crea el enlace");
const r1 = await fetch(`${base}/carnet/${token}`);
const h1 = (await r1.text()).replace(/<!-- -->/g, "");
ok(r1.status === 200 && h1.includes(`Carnet de ${m.nombre}`), "el enlace abre el carnet");
ok(/noindex/.test(h1) && /no-referrer/.test(h1), "la página pide no indexarse ni enviar Referer");
const r2 = await fetch(`${base}/carnet/token-que-no-existe-0123456789`);
ok((await r2.text()).includes("ya no sirve"), "un token inventado muestra «ya no sirve»");
const { data: e } = await admin
  .from("enlaces_carnet")
  .select("id")
  .eq("mascota_id", m.id)
  .is("revocado_en", null)
  .order("creado_en", { ascending: false })
  .limit(1)
  .single();
ok(
  (await rec.rpc("revocar_enlace_carnet", { p_enlace: e.id })).error === null,
  "recepción revoca el enlace",
);
const h3 = await (await fetch(`${base}/carnet/${token}`)).text();
ok(h3.includes("ya no sirve"), "el enlace revocado deja de abrir");
