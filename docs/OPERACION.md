# Operación y manuales

> **Guía técnica, no asesoría legal.** Un abogado debe revisar los plazos y los avisos antes de usar datos reales.

Qué hacer para poner el sistema en marcha, respaldarlo y enseñárselo al equipo. Las pruebas automáticas viven en [Seguridad](SEGURIDAD.md) y en `supabase/tests/database/`.

## Poner en marcha (local)

1. `npm install` y copiar `.env.example` a `.env.local`.
2. `npx supabase start -x imgproxy,logflare,vector,studio,edge-runtime,supavisor`. Con las llaves que imprime se llenan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SERVICE_ROLE_KEY`.
3. `npx supabase db reset` carga las migraciones y los datos de demostración (todo ficticio).
4. `npm run dev`. Usuarios demo: `gerencia@`, `recepcion@` y `peluquero@lomito.test`, contraseña `Lomito-Demo-2026`. Gerencia pide el segundo paso con una app de códigos.
5. Los correos (invitaciones, recuperación) se leen en <http://127.0.0.1:54324>.

## Variables de entorno

| Variable | Para qué | Dónde vive |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | El navegador y el servidor hablan con Supabase | Pública (no es secreta) |
| `SUPABASE_SERVICE_ROLE_KEY` | Reservas web, carnet, webhook, bloqueo de acceso | **Solo servidor** |
| `ACCESO_PEPPER` | Sal del hash de correos e IP en los límites | **Solo servidor** |
| `NEXT_PUBLIC_SITIO_URL`, `NEGOCIO_SLUG` | Enlaces absolutos y qué negocio muestra la web | Servidor |
| `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_TOKEN` | Firma del webhook de Meta, verificación y envío (opcional) | **Solo servidor** |

Ninguna va al repositorio. En producción, en los secretos del alojamiento.

## Respaldos

- `npm run respaldo` guarda los datos del esquema `public` en `backups/` (ignorada por git) y borra los de más de **30 días**, el plazo de [Cumplimiento](CUMPLIMIENTO.md). Para una base remota: `supabase db dump --db-url "$URL" --data-only --schema public -f archivo.sql`.
- Los respaldos contienen datos de personas: se guardan cifrados, fuera del repositorio y a nombre de la peluquería.
- **Probar la restauración** al menos una vez antes de la entrega: `npx supabase db reset` y luego `psql "$URL" -f archivo.sql`. Un respaldo que nunca se restauró no es un respaldo.
- Los usuarios de acceso (`auth.users`) no entran en este respaldo; gerencia vuelve a invitar al equipo.

## Pruebas

| Comando | Qué comprueba |
|---|---|
| `npm run check` | Lint, formato, tipos, pruebas unitarias y compilación |
| `npm run test:db` | Pruebas pgTAP: RLS, cruces de agenda, tablero, carnet, WhatsApp |
| `npm run test:acceso` · `test:reservas` · `test:agenda` · `test:tablero` · `test:recuperacion` | Flujos reales contra Supabase local (después de `db reset`) |
| `npm run test:carnet` · `test:whatsapp` | Además necesitan la app en marcha: `npm run build && npm start` |

## Manual rápido por rol

**Recepción.** *Agenda*: ve el día, confirma o cancela citas y crea una desde «Nueva cita» (el precio y la duración los calcula el sistema). *Tablero*: pulsa «Recibir» al llegar la mascota; cuando queda lista aparece «Avisar por WhatsApp» (solo si el dueño aceptó avisos): abre el chat y marca «Ya lo envié». *Mascotas*: alergias, notas de manejo y el enlace del carnet (se muestra una sola vez; se puede revocar). *Conversaciones*: atiende lo que el asistente pasó a una persona y los refuerzos de vacunas por recordar.

**Peluquero / veterinario.** *Tablero*: mueve solo sus visitas («Empezar», «Dejar lista»); la entrega la registra recepción. Ve alergias y notas de manejo. Veterinaria registra las vacunas en la ficha de la mascota; el peso lo anota cualquiera del equipo.

**Gerencia.** Todo lo anterior, más *Usuarios* (invitar, cambiar rol, desactivar), *Servicios* y *Horario* (los precios de la web salen de aquí) y *Auditoría*. Entra con contraseña y segundo paso.

**Si alguien olvida su contraseña:** «Olvidé mi contraseña» en la pantalla de acceso. Si pierde el segundo paso, otro gerente debe reiniciarlo (pendiente: pantalla para hacerlo).

## Antes de usar datos reales

- [ ] Abogado revisó aviso de privacidad, contrato y plazos (`docs/CUMPLIMIENTO.md`).
- [ ] Cuentas de Supabase, Meta y alojamiento a nombre de la peluquería.
- [ ] Control anti-bots (Cloudflare Turnstile) en el formulario de reservas y en la recuperación de contraseña.
- [ ] SMTP propio para los correos de acceso (el de pruebas solo funciona en local).
- [ ] Respaldo restaurado con éxito al menos una vez.
- [ ] Evaluación y autorización firmadas **antes** de encender cualquier IA (hoy está apagada).
