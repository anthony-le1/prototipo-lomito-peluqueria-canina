// Webhook de WhatsApp con firma real contra la app en marcha (npm run build && npm start, puerto 3000).
// Requiere WHATSAPP_APP_SECRET y WHATSAPP_VERIFY_TOKEN en .env.local y el número demo del seed.
import { createRequire } from "node:module";
import { createHmac, randomUUID } from "node:crypto";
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
const contacto = "5939" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0");

const cuerpo = (numero, id, texto) =>
  JSON.stringify({
    entry: [
      {
        changes: [
          {
            value: {
              metadata: { phone_number_id: numero },
              messages: [{ id, from: contacto, type: "text", text: { body: texto } }],
            },
          },
        ],
      },
    ],
  });
const firma = (c, s = env.WHATSAPP_APP_SECRET) =>
  "sha256=" + createHmac("sha256", s).update(c).digest("hex");
const enviar = (c, f) =>
  fetch(`${base}/api/whatsapp`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(f ? { "x-hub-signature-256": f } : {}) },
    body: c,
  });
const salientes = async () =>
  (
    await admin
      .from("mensajes")
      .select("contenido, estado")
      .eq("direccion", "saliente")
      .eq(
        "conversacion_id",
        (await admin.from("conversaciones").select("id").eq("contacto", contacto).maybeSingle())
          .data?.id ?? randomUUID(),
      )
  ).data ?? [];

// verificación de Meta
ok(
  (
    await fetch(
      `${base}/api/whatsapp?hub.mode=subscribe&hub.verify_token=${env.WHATSAPP_VERIFY_TOKEN}&hub.challenge=777`,
    )
  ).status === 200,
  "GET con el token correcto responde",
);
ok(
  (await fetch(`${base}/api/whatsapp?hub.mode=subscribe&hub.verify_token=otro&hub.challenge=777`))
    .status === 403,
  "GET con token falso se rechaza",
);

// firmas
const c1 = cuerpo("demo-numero-0001", "wamid." + randomUUID(), "precios");
ok((await enviar(c1, null)).status === 401, "sin firma: 401");
ok((await enviar(c1, firma(c1, "otro-secreto"))).status === 401, "firma falsa: 401");
ok((await enviar(c1 + " ", firma(c1))).status === 401, "cuerpo alterado: 401");
ok((await salientes()).length === 0, "nada de lo rechazado dejó mensajes");

// mensaje válido
ok((await enviar(c1, firma(c1))).status === 200, "mensaje firmado: 200");
let s = await salientes();
ok(
  s.length === 1 && /Baño/.test(s[0].contenido) && s[0].estado === "por_enviar",
  "el agente respondió con los precios (queda por enviar: no hay token de Meta)",
);
ok(
  (await enviar(c1, firma(c1))).status === 200 && (await salientes()).length === 1,
  "el mismo mensaje repetido no se responde dos veces",
);

// número desconocido
const c2 = cuerpo("numero-que-no-existe", "wamid." + randomUUID(), "hola");
ok((await enviar(c2, firma(c2))).status === 200, "número desconocido: 200 sin efecto");
ok(
  (await admin.from("conversaciones").select("id").eq("contacto", contacto)).data.length === 1,
  "no creó otra conversación",
);

// emergencia
const c3 = cuerpo("demo-numero-0001", "wamid." + randomUUID(), "mi perro convulsiona");
await enviar(c3, firma(c3));
const { data: conv } = await admin
  .from("conversaciones")
  .select("estado, motivo_humano")
  .eq("contacto", contacto)
  .single();
ok(
  conv.estado === "humano" && conv.motivo_humano === "emergencia",
  "la emergencia pasó a una persona",
);
const c4 = cuerpo("demo-numero-0001", "wamid." + randomUUID(), "precios");
await enviar(c4, firma(c4));
ok((await salientes()).length === 2, "con una persona a cargo, el asistente deja de responder");

await admin.from("conversaciones").delete().eq("contacto", contacto);
