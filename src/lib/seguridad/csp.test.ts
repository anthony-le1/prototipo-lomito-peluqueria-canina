import assert from "node:assert/strict";
import { test } from "node:test";
import { construirCsp, generarNonce } from "./csp.ts";

test("cada nonce es distinto y no está vacío", () => {
  const a = generarNonce();
  const b = generarNonce();
  assert.ok(a.length >= 20);
  assert.notEqual(a, b);
});

test("producción: nonce, sin unsafe-eval ni unsafe-inline, y bloquea marcos y objetos", () => {
  const csp = construirCsp({ nonce: "abc123", supabaseUrl: "https://x.supabase.co" });
  assert.match(csp, /script-src 'self' 'nonce-abc123' 'strict-dynamic'/);
  assert.doesNotMatch(csp, /unsafe-eval|unsafe-inline/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /upgrade-insecure-requests/);
});

test("desarrollo: permite unsafe-eval y no fuerza https", () => {
  const csp = construirCsp({ nonce: "abc123", desarrollo: true });
  assert.match(csp, /'unsafe-eval'/);
  assert.doesNotMatch(csp, /upgrade-insecure-requests/);
});

test("connect-src admite solo el origen de Supabase, con su WebSocket", () => {
  const csp = construirCsp({ nonce: "n", supabaseUrl: "https://abc.supabase.co/rest/v1" });
  assert.match(
    csp,
    /connect-src 'self' https:\/\/abc\.supabase\.co wss:\/\/abc\.supabase\.co(;|$)/,
  );
});

test("connect-src local usa ws:// con el puerto", () => {
  const csp = construirCsp({ nonce: "n", supabaseUrl: "http://127.0.0.1:54321" });
  assert.match(csp, /http:\/\/127\.0\.0\.1:54321 ws:\/\/127\.0\.0\.1:54321/);
});
