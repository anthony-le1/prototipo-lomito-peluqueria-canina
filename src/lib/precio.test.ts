import assert from "node:assert/strict";
import { test } from "node:test";
import { calcular, desde, dinero, duracion, type ServicioWeb } from "./precio.ts";
import { resumenHorario } from "./horario.ts";

const bano: ServicioWeb = {
  id: "1",
  nombre: "Baño",
  tipo: "bano",
  descripcion: null,
  imagen: null,
  precio_base: 18,
  duracion_min: 60,
  orden: 1,
  tamanos: [
    { tamano: "pequeno", recargo: 0, minutos_extra: 0 },
    { tamano: "mediano", recargo: 6, minutos_extra: 20 },
    { tamano: "grande", recargo: 12, minutos_extra: 40 },
  ],
};

test("el precio y la duración dependen del tamaño y los extras", () => {
  assert.deepEqual(calcular(bano, "pequeno", []), { precio: 18, minutos: 60 });
  assert.deepEqual(calcular(bano, "grande", []), { precio: 30, minutos: 100 });
  const unas = { id: "e", nombre: "Uñas", precio: 4, minutos: 10 };
  assert.deepEqual(calcular(bano, "mediano", [unas]), { precio: 28, minutos: 90 });
});

test("desde usa el recargo más barato", () => assert.equal(desde(bano), 18));

test("formato de dinero y duración", () => {
  assert.equal(dinero(18), "$18");
  assert.equal(dinero(18.5), "$18,50");
  assert.equal(duracion(100), "1 h 40 min");
  assert.equal(duracion(120), "2 h");
  assert.equal(duracion(45), "45 min");
});

test("el horario agrupa días seguidos", () => {
  const filas = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    dia_semana: d,
    abre: d === 0 ? null : "09:00:00",
    cierra: d === 0 ? null : "19:00:00",
  }));
  assert.deepEqual(resumenHorario(filas), ["Lunes a sábado: 09:00–19:00", "Domingo: cerrado"]);
});
