import assert from "node:assert/strict";
import { test } from "node:test";
import { responder, type ContextoAgente } from "./agente.ts";

const ctx: ContextoAgente = {
  negocio: "Lomito",
  servicios: [
    { nombre: "Baño", desde: 18 },
    { nombre: "Baño y corte", desde: 28 },
  ],
  horario: ["Lunes a sábado: 09:00–19:00", "Domingo: cerrado"],
  direccion: null,
  urlReserva: "https://ejemplo.invalid/reservar",
  visitas: [],
};

test("una emergencia pasa a una persona y no da consejos médicos", () => {
  for (const t of [
    "Mi perro está convulsionando",
    "ES UNA EMERGENCIA",
    "se atragantó y no respira",
    "comió veneno",
  ]) {
    const r = responder(t, ctx);
    assert.equal(r.humano, "emergencia", t);
    assert.doesNotMatch(r.texto, /vomit|leche|agua|medicin/i);
  }
});

test("la emergencia gana sobre otras palabras del mensaje", () => {
  assert.equal(responder("quiero reservar un baño, es urgente, sangra", ctx).humano, "emergencia");
});

test("pedir una persona o reclamar pasa a una persona", () => {
  assert.equal(responder("quiero hablar con alguien", ctx).humano, "pidio_persona");
  assert.equal(responder("tengo una queja", ctx).humano, "pidio_persona");
});

test("precios y horario salen del contexto", () => {
  assert.match(responder("¿cuánto cuesta el baño?", ctx).texto, /Baño y corte: desde \$28/);
  assert.match(responder("a qué hora abren", ctx).texto, /Lunes a sábado: 09:00–19:00/);
});

test("reservar manda al enlace de reservas", () => {
  assert.match(responder("quiero un turno", ctx).texto, /ejemplo\.invalid\/reservar/);
});

test("el estado de la mascota solo se dice si hay una visita abierta", () => {
  assert.match(responder("¿ya está lista?", ctx).texto, /No veo una visita/);
  const con = { ...ctx, visitas: [{ mascota: "Lola", estado: "lista" }] };
  assert.match(responder("¿ya está lista?", con).texto, /Lola ya está lista para retirar/);
});

test("lo que no entiende pasa a una persona en vez de inventar", () => {
  const r = responder("cuál es la capital de Francia", ctx);
  assert.equal(r.humano, "no_entendido");
});

test("un saludo devuelve el menú", () => {
  assert.match(responder("Hola", ctx).texto, /precios/);
});
