// Recuperación de contraseña con el correo real de Mailpit. Cambia la clave de recepción demo:
// después ejecuta `npx supabase db reset` para volver a los datos de demostración.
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
const nuevo = () =>
  createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
const MAIL = "http://127.0.0.1:54324/api/v1";
const correo = "recepcion@lomito.test";

await fetch(`${MAIL}/messages`, { method: "DELETE" });
ok(!(await nuevo().auth.resetPasswordForEmail(correo)).error, "se pide el enlace de recuperación");
await new Promise((r) => setTimeout(r, 1500));
const lista = await (await fetch(`${MAIL}/messages`)).json();
const msg = lista.messages.find((m) => m.To.some((t) => t.Address === correo));
ok(!!msg, "llegó el correo");
const html = (await (await fetch(`${MAIL}/message/${msg.ID}`)).json()).HTML;
const token = html.match(/token_hash=([^&"]+)&(?:amp;)?type=recovery/)?.[1];
ok(!!token, "el correo trae el enlace /auth/confirmar con type=recovery");

const c = nuevo();
ok(
  !(await c.auth.verifyOtp({ type: "recovery", token_hash: token })).error,
  "el enlace abre una sesión de recuperación",
);
ok(
  !(await c.auth.updateUser({ password: "Clave-Nueva-2027x" })).error,
  "se elige la contraseña nueva",
);
ok(
  (await nuevo().auth.signInWithPassword({ email: correo, password: "Lomito-Demo-2026" })).error !==
    null,
  "la contraseña vieja ya no sirve",
);
ok(
  (await nuevo().auth.signInWithPassword({ email: correo, password: "Clave-Nueva-2027x" }))
    .error === null,
  "entra con la nueva",
);
ok(
  (await nuevo().auth.verifyOtp({ type: "recovery", token_hash: token })).error !== null,
  "el mismo enlace no se puede usar dos veces",
);
