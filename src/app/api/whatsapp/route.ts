import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { horarioDe, serviciosDe } from "@/lib/whatsapp/contexto";
import { responder } from "@/lib/whatsapp/agente";
import { enviarTexto } from "@/lib/whatsapp/enviar";
import { firmaValida } from "@/lib/whatsapp/firma";
import { crearClienteAdmin } from "@/lib/supabase/admin";

// Webhook de WhatsApp Cloud API. Orden: 1) firma, 2) negocio por número, 3) mensaje único, 4) respuesta.
// Los registros técnicos llevan solo identificadores, nunca teléfonos ni textos.

const iguales = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Verificación inicial que pide Meta al configurar el webhook. */
export function GET(req: NextRequest) {
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  const p = req.nextUrl.searchParams;
  if (
    token &&
    p.get("hub.mode") === "subscribe" &&
    iguales(p.get("hub.verify_token") ?? "", token)
  ) {
    return new NextResponse(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse(null, { status: 403 });
}

const esquema = z.object({
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          value: z.object({
            metadata: z.object({ phone_number_id: z.string() }).optional(),
            messages: z
              .array(
                z.object({
                  id: z.string(),
                  from: z.string(),
                  type: z.string(),
                  text: z.object({ body: z.string() }).optional(),
                }),
              )
              .optional(),
          }),
        }),
      ),
    }),
  ),
});

export async function POST(req: NextRequest) {
  const secreto = process.env.WHATSAPP_APP_SECRET;
  if (!secreto) return new NextResponse(null, { status: 503 });

  const cuerpo = await req.text();
  if (
    cuerpo.length > 256_000 ||
    !firmaValida(cuerpo, req.headers.get("x-hub-signature-256"), secreto)
  ) {
    return new NextResponse(null, { status: 401 });
  }
  let json: unknown;
  try {
    json = JSON.parse(cuerpo);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const p = esquema.safeParse(json);
  if (!p.success) return new NextResponse(null, { status: 200 }); // eventos que no son mensajes

  const admin = crearClienteAdmin();
  for (const entrada of p.data.entry) {
    for (const cambio of entrada.changes) {
      const numeroId = cambio.value.metadata?.phone_number_id;
      if (!numeroId) continue;
      for (const m of cambio.value.messages ?? []) {
        const { data: reg } = await admin.rpc("registrar_mensaje_entrante", {
          p_numero: numeroId,
          p_contacto: m.from,
          p_wa_id: m.id,
          p_texto: m.type === "text" ? (m.text?.body ?? "") : "[mensaje no de texto]",
        });
        const fila = Array.isArray(reg) ? reg[0] : reg;
        // Número desconocido, mensaje repetido o conversación atendida por una persona: no se responde
        if (!fila || !fila.o_nuevo || fila.o_estado !== "bot") continue;

        const texto = m.type === "text" ? (m.text?.body ?? "") : "";
        const [servicios, horario, visitas, negocio] = await Promise.all([
          serviciosDe(fila.o_negocio),
          horarioDe(fila.o_negocio),
          admin.rpc("estado_visita_contacto", { p_negocio: fila.o_negocio, p_contacto: m.from }),
          admin.from("negocios").select("nombre, slug").eq("id", fila.o_negocio).single(),
        ]);
        const sitio = process.env.NEXT_PUBLIC_SITIO_URL ?? "";
        const r = responder(texto, {
          negocio: negocio.data?.nombre ?? "la peluquería",
          servicios,
          horario: horario.horario,
          direccion: horario.direccion,
          urlReserva: `${sitio}/reservar`,
          visitas: (visitas.data ?? []).map((v: { mascota: string; estado: string }) => ({
            mascota: v.mascota,
            estado: v.estado,
          })),
        });
        const { data: id } = await admin.rpc("registrar_respuesta", {
          p_conversacion: fila.o_conversacion,
          p_texto: r.texto,
          p_humano: r.humano ?? null,
        });
        if (id && (await enviarTexto(numeroId, m.from, r.texto)))
          await admin.rpc("marcar_mensaje_enviado", { p_mensaje: id });
      }
    }
  }
  return new NextResponse(null, { status: 200 });
}
