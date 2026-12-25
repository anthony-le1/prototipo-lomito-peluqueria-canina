-- Pruebas de la S1: acceso, usuarios y roles. Datos ficticios; todo se deshace al final.
begin;
select plan(22);

insert into public.negocios (id, nombre, slug) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Negocio A', 'negocio-a'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'Negocio B', 'negocio-b');

insert into auth.users (id, aud, role, email, invited_at) values
  ('a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'gerente-a@prueba.invalid', null),
  ('a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'recepcion-a@prueba.invalid', null),
  ('b0000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'gerente-b@prueba.invalid', null),
  ('c0000000-0000-0000-0000-000000000010', 'authenticated', 'authenticated', 'nuevo@prueba.invalid', now()),
  ('c0000000-0000-0000-0000-000000000011', 'authenticated', 'authenticated', 'viejo@prueba.invalid', now() - interval '1 hour'),
  ('c0000000-0000-0000-0000-000000000012', 'authenticated', 'authenticated', 'sin-invitar@prueba.invalid', null);

insert into public.perfiles (id, negocio_id, nombre, rol) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Gerente A',   'gerencia'),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Recepción A', 'recepcion'),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-00000000000b', 'Gerente B',   'gerencia');

-- ───────────── Bloqueo de acceso ─────────────
select is(public.acceso_bloqueado('h1'), false, 'Sin intentos no hay bloqueo');
select public.registrar_intento_acceso('h1', null, false);
select public.registrar_intento_acceso('h1', null, false);
select is(public.acceso_bloqueado('h1'), false, 'Dos fallos no bloquean');
select public.registrar_intento_acceso('h1', null, false);
select is(public.acceso_bloqueado('h1'), true, 'Tres fallos seguidos bloquean');
select is(public.acceso_bloqueado('otro'), false, 'El bloqueo es por cuenta');

insert into public.intentos_login (clave_hash, exitoso, creado_en) values
  ('h2', false, now() - interval '20 minutes'), ('h2', false, now() - interval '19 minutes'),
  ('h2', false, now() - interval '18 minutes');
select is(public.acceso_bloqueado('h2'), false, 'A los 15 minutos el bloqueo termina');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$select public.acceso_bloqueado('h1')$$, '42501', null, 'El navegador no consulta bloqueos');

-- ───────────── Recepción no administra usuarios ─────────────
select throws_ok($$select public.crear_perfil_invitado('c0000000-0000-0000-0000-000000000010', 'Nuevo', 'peluquero')$$,
  '42501', null, 'Recepción no invita');
select throws_ok($$select public.cambiar_rol_usuario('a0000000-0000-0000-0000-000000000002', 'gerencia')$$,
  '42501', null, 'Recepción no se sube de rol');
select throws_ok($$select public.cambiar_estado_usuario('a0000000-0000-0000-0000-000000000001', false)$$,
  '42501', null, 'Recepción no desactiva a gerencia');
select lives_ok($$select public.registrar_evento_sesion('login')$$, 'Recepción deja su evento de acceso');
select throws_ok($$select public.registrar_evento_sesion('borrar_todo')$$, '22023', null, 'Solo se admiten eventos de sesión conocidos');
select is((select rol from public.mi_perfil()), 'recepcion', 'mi_perfil devuelve el rol propio');
reset role;

-- ───────────── Gerencia sin segundo paso ─────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$select public.crear_perfil_invitado('c0000000-0000-0000-0000-000000000010', 'Nuevo', 'peluquero')$$,
  '42501', null, 'Gerencia sin dos pasos no invita');
select is((select rol from public.mi_perfil()), 'gerencia', 'mi_perfil responde aunque falte el segundo paso');

-- ───────────── Gerencia con segundo paso ─────────────
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select lives_ok($$select public.crear_perfil_invitado('c0000000-0000-0000-0000-000000000010', 'Nuevo Peluquero', 'peluquero')$$,
  'Gerencia con dos pasos invita');
select throws_ok($$select public.crear_perfil_invitado('c0000000-0000-0000-0000-000000000011', 'Viejo', 'peluquero')$$,
  '22023', null, 'No se adopta una invitación vieja');
select throws_ok($$select public.crear_perfil_invitado('c0000000-0000-0000-0000-000000000012', 'Sin invitar', 'peluquero')$$,
  '22023', null, 'No se adopta una cuenta que no fue invitada');
select lives_ok($$select public.cambiar_rol_usuario('a0000000-0000-0000-0000-000000000002', 'veterinario')$$, 'Gerencia cambia un rol');
select throws_ok($$select public.cambiar_rol_usuario('a0000000-0000-0000-0000-000000000001', 'recepcion')$$,
  '42501', null, 'Gerencia no cambia su propio rol');
select throws_ok($$select public.cambiar_rol_usuario('b0000000-0000-0000-0000-000000000003', 'recepcion')$$,
  'P0002', null, 'Gerencia no toca usuarios de otro negocio');
select lives_ok($$select public.cambiar_estado_usuario('a0000000-0000-0000-0000-000000000002', false)$$, 'Gerencia desactiva a alguien');
select is((select count(*) from public.auditoria where accion in ('usuario_invitado','rol_cambiado','usuario_desactivado')),
  3::bigint, 'Cada cambio de usuarios quedó en la auditoría');
reset role;

select * from finish();
rollback;
