import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { firmaValida } from "./firma.ts";

const cuerpo = '{"entry":[]}';
const firma = (c: string, s: string) => "sha256=" + createHmac("sha256", s).update(c).digest("hex");

test("acepta la firma correcta", () =>
  assert.equal(firmaValida(cuerpo, firma(cuerpo, "secreto"), "secreto"), true));
test("rechaza una firma hecha con otro secreto", () =>
  assert.equal(firmaValida(cuerpo, firma(cuerpo, "otro"), "secreto"), false));
test("rechaza si el cuerpo cambió", () =>
  assert.equal(firmaValida(cuerpo + " ", firma(cuerpo, "secreto"), "secreto"), false));
test("rechaza sin encabezado, sin prefijo o con basura", () => {
  assert.equal(firmaValida(cuerpo, null, "secreto"), false);
  assert.equal(firmaValida(cuerpo, "abc", "secreto"), false);
  assert.equal(firmaValida(cuerpo, "sha256=zzzz", "secreto"), false);
});
