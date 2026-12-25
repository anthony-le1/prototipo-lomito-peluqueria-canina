// Agente de WhatsApp por reglas. No usa IA: el menú, los precios y el horario salen de la base.
// Nunca da consejos médicos: ante una emergencia o un tema que no domina, pasa a una persona.

export type ServicioAgente = { nombre: string; desde: number };
export type VisitaAgente = { mascota: string; estado: string };

export type ContextoAgente = {
  negocio: string;
  servicios: ServicioAgente[];
  horario: string[];
  direccion: string | null;
  urlReserva: string;
  visitas: VisitaAgente[];
};

export type Respuesta = { texto: string; humano?: "emergencia" | "pidio_persona" | "no_entendido" };

const normalizar = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const EMERGENCIA =
  /emerg|urgen|sangr|convuls|respir|veneno|toxic|atropell|envenen|se ahoga|no reacciona|inconsciente/;
const PERSONA = /persona|humano|asesor|alguien|recepcion|encargad|hablar con/;
const RECLAMO = /reclam|queja|molest|mal servicio|devol|reembols/;
const ESTADO = /lista|listo|estado|termin|falta|ya salio|como va/;
const PRECIOS = /precio|cuanto|cuesta|costo|tarifa|valor/;
const HORARIO = /horario|hora|abren|cierran|atienden|direccion|donde|ubica|llegar/;
const RESERVA = /reserv|turno|cita|agendar|agenda|quiero (un|el) (bano|corte)|bano|corte|pelu/;
const SALUDO = /^(hola|buen|buenas|hey|saludos)/;

const dinero = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

const ESTADOS: Record<string, string> = {
  espera: "ya llegó y está en espera",
  en_proceso: "está siendo atendido",
  lista: "ya está lista para retirar",
};

export function menu(c: ContextoAgente): string {
  return `Hola, soy el asistente de ${c.negocio}. Puedes escribirme:\n• «precios»\n• «horario»\n• «reservar»\n• «está lista mi mascota»\n• «persona» para hablar con el equipo`;
}

/** Decide la respuesta a un mensaje. Es una función pura: misma entrada, misma salida. */
export function responder(texto: string, c: ContextoAgente): Respuesta {
  const t = normalizar(texto);
  if (!t) return { texto: menu(c) };

  // 1. Emergencias: siempre primero, sin consejo médico
  if (EMERGENCIA.test(t)) {
    return {
      texto:
        "Esto parece una emergencia. Aviso ahora mismo a una persona del equipo para que te atienda. Si puedes, llama o ven a la clínica sin esperar más mensajes.",
      humano: "emergencia",
    };
  }
  // 2. Reclamos o pedido explícito de una persona
  if (RECLAMO.test(t) || PERSONA.test(t)) {
    return {
      texto:
        "Claro, te paso con una persona del equipo. En horario de atención suele responder en pocos minutos.",
      humano: "pidio_persona",
    };
  }
  // 3. Estado de la mascota hoy
  if (ESTADO.test(t)) {
    if (c.visitas.length === 0) {
      return {
        texto:
          "No veo una visita tuya abierta hoy. Si crees que es un error, escribe «persona» y te ayuda el equipo.",
      };
    }
    return {
      texto: c.visitas
        .map((v) => `${v.mascota} ${ESTADOS[v.estado] ?? "está en la peluquería"}.`)
        .join("\n"),
    };
  }
  if (PRECIOS.test(t)) {
    const lista = c.servicios.map((s) => `• ${s.nombre}: desde ${dinero(s.desde)}`).join("\n");
    return {
      texto: `Nuestros servicios:\n${lista}\nEl precio final depende del tamaño y los extras. Reserva en ${c.urlReserva}`,
    };
  }
  if (HORARIO.test(t)) {
    const dir = c.direccion ? `\nDirección: ${c.direccion}` : "";
    return { texto: `Horario:\n${c.horario.join("\n")}${dir}` };
  }
  if (RESERVA.test(t)) {
    return {
      texto: `Puedes reservar tu turno en ${c.urlReserva}. Ahí eliges servicio, tamaño y hora libre, y ves el precio al instante.`,
    };
  }
  if (SALUDO.test(t)) return { texto: menu(c) };

  return {
    texto:
      "Eso prefiero confirmarlo con una persona del equipo para no darte un dato equivocado. Te paso con ellos.",
    humano: "no_entendido",
  };
}
