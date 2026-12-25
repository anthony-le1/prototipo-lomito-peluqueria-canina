// Prueba del flujo de acceso contra Supabase local (usuarios ficticios del seed).
// Requiere: supabase start, db reset y .env.local. Ejecuta: npm run test:acceso
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
const P = process.cwd();
const { createClient } = createRequire(P + "/package.json")("@supabase/supabase-js");
const env = Object.fromEntries(
  readFileSync(P + "/.env.local", "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL,
  pub = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const nuevo = () => createClient(url, pub, { auth: { persistSession: false } });
const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const ok = (c, m) => {
  console.log(c ? "OK   " : "FALLA", m);
  if (!c) process.exitCode = 1;
};

function b32(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of s.replace(/=+$/, "").toUpperCase())
    bits += A.indexOf(c).toString(2).padStart(5, "0");
  const b = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) b.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(b);
}
function totp(secret) {
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac("sha1", b32(secret)).update(c).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}

// 1. Recepción entra y no administra usuarios
const rec = nuevo();
let r = await rec.auth.signInWithPassword({
  email: "recepcion@lomito.test",
  password: "Lomito-Demo-2026",
});
ok(!r.error, "recepción inicia sesión");
ok((await rec.rpc("mi_perfil")).data?.[0]?.rol === "recepcion", "mi_perfil devuelve recepción");
ok(
  (
    await rec.rpc("cambiar_estado_usuario", {
      p_usuario: "22222222-2222-2222-2222-222222222203",
      p_activo: false,
    })
  ).error?.code === "42501",
  "recepción no desactiva usuarios (API)",
);
ok((await rec.from("auditoria").select("id")).data?.length === 0, "recepción no lee la auditoría");

// 2. Gerencia: sin segundo paso no invita; con TOTP sí
const ger = nuevo();
r = await ger.auth.signInWithPassword({
  email: "gerencia@lomito.test",
  password: "Lomito-Demo-2026",
});
ok(!r.error, "gerencia inicia sesión");
ok(
  (await ger.from("perfiles").select("id")).data?.length === 0,
  "gerencia sin segundo paso no lee perfiles",
);
let aal = (await ger.auth.mfa.getAuthenticatorAssuranceLevel()).data;
ok(aal.currentLevel === "aal1", "gerencia queda en aal1");
const en = await ger.auth.mfa.enroll({ factorType: "totp", friendlyName: "Lomito" });
ok(!en.error, "gerencia inscribe TOTP " + (en.error?.message ?? ""));
const v = await ger.auth.mfa.challengeAndVerify({
  factorId: en.data.id,
  code: totp(en.data.totp.secret),
});
ok(!v.error, "gerencia verifica el código " + (v.error?.message ?? ""));
aal = (await ger.auth.mfa.getAuthenticatorAssuranceLevel()).data;
ok(aal.currentLevel === "aal2", "gerencia pasa a aal2");
ok(
  (await ger.from("perfiles").select("id")).data?.length === 3,
  "gerencia con dos pasos ve su equipo",
);
ok(
  !(await ger.rpc("registrar_evento_sesion", { p_accion: "mfa_verificado" })).error,
  "queda el evento de segundo paso",
);

// 3. Invitación por correo
const correo = `nuevo${Date.now()}@prueba.test`;
const inv = await admin.auth.admin.inviteUserByEmail(correo);
ok(!inv.error, "el servidor invita por correo " + (inv.error?.message ?? ""));
const pf = await ger.rpc("crear_perfil_invitado", {
  p_usuario: inv.data.user.id,
  p_nombre: "Invitado Prueba",
  p_rol: "veterinario",
});
ok(!pf.error, "gerencia crea el perfil del invitado " + (pf.error?.message ?? ""));
await new Promise((r) => setTimeout(r, 1500));
const lista = await (
  await fetch("http://127.0.0.1:54324/api/v1/search?query=" + encodeURIComponent("to:" + correo))
).json();
const msg = await (
  await fetch("http://127.0.0.1:54324/api/v1/message/" + lista.messages[0].ID)
).json();
const m = /token_hash=([^&"]+)&(?:amp;)?type=invite/.exec(msg.HTML);
ok(!!m && msg.HTML.includes("/auth/confirmar"), "el correo trae el enlace a /auth/confirmar");
const inv2 = nuevo();
const vo = await inv2.auth.verifyOtp({ type: "invite", token_hash: m[1] });
ok(!vo.error, "el enlace de invitación inicia sesión " + (vo.error?.message ?? ""));
const debil = await inv2.auth.updateUser({ password: "corta1A" });
ok(!!debil.error, "una contraseña débil se rechaza");
const fuerte = await inv2.auth.updateUser({ password: "Clave-Nueva-2026x" });
ok(!fuerte.error, "contraseña fuerte aceptada " + (fuerte.error?.message ?? ""));
ok(
  (await inv2.rpc("mi_perfil")).data?.[0]?.rol === "veterinario",
  "el invitado entra como veterinario",
);
const reuso = await nuevo().auth.verifyOtp({ type: "invite", token_hash: m[1] });
ok(!!reuso.error, "el enlace no se puede reutilizar");

// 4. Gerencia administra
const idInv = inv.data.user.id;
ok(
  !(await ger.rpc("cambiar_rol_usuario", { p_usuario: idInv, p_rol: "peluquero" })).error,
  "gerencia cambia el rol",
);
ok(
  !(await ger.rpc("cambiar_estado_usuario", { p_usuario: idInv, p_activo: false })).error,
  "gerencia desactiva al invitado",
);
ok(
  !(await inv2.rpc("mi_perfil")).error &&
    (await inv2.from("negocios").select("id")).data?.length === 0,
  "el desactivado ya no lee su negocio",
);
const aud = (
  await ger.from("auditoria").select("accion").order("id", { ascending: false }).limit(10)
).data.map((a) => a.accion);
console.log("     auditoría reciente:", aud.join(", "));
ok(
  ["usuario_invitado", "rol_cambiado", "usuario_desactivado", "mfa_verificado"].every((a) =>
    aud.includes(a),
  ),
  "la auditoría registró todo",
);
ok(
  !!(await ger.from("auditoria").update({ accion: "x" }).eq("accion", "rol_cambiado")).error,
  "la auditoría no se edita por la API",
);

// 5. Bloqueo
const h = "hash-prueba-" + Date.now();
for (let i = 0; i < 3; i++)
  await admin.rpc("registrar_intento_acceso", { p_clave_hash: h, p_ip: null, p_exitoso: false });
ok(
  (await admin.rpc("acceso_bloqueado", { p_clave_hash: h })).data === true,
  "tres fallos bloquean",
);
ok(
  !!(await nuevo().rpc("acceso_bloqueado", { p_clave_hash: h })).error,
  "el navegador no consulta bloqueos",
);

// limpieza del invitado de prueba
await admin.from("perfiles").update({ activo: false }).eq("id", idInv);
