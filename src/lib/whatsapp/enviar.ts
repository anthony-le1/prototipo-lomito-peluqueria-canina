import "server-only";

/**
 * Envía un texto por la API de WhatsApp Cloud (Meta). Solo si el servidor tiene WHATSAPP_TOKEN;
 * sin él, el mensaje queda «por enviar» y no se pierde. Nunca se registran teléfonos ni textos.
 */
export async function enviarTexto(numeroId: string, para: string, texto: string): Promise<boolean> {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token) return false;
  try {
    const r = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(numeroId)}/messages`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: para,
          type: "text",
          text: { body: texto },
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    return r.ok;
  } catch {
    return false;
  }
}
