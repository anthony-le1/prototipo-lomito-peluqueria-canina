-- Pruebas de la migración base (S0). Datos ficticios; todo se deshace al final.
begin;
select plan(31);

-- ───────────── Datos de prueba ─────────────
insert into public.negocios (id, nombre, slug) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Negocio A', 'negocio-a'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'Negocio B', 'negocio-b');

insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'gerente-a@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'recepcion-a@prueba.invalid'),
  ('b0000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'gerente-b@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'inactivo-a@prueba.invalid');

insert into public.perfiles (id, negocio_id, nombre, rol, activo) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Gerente A',   'gerencia',  true),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Recepción A', 'recepcion', true),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-00000000000b', 'Gerente B',   'gerencia',  true),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Inactivo A',  'recepcion', false);

insert into public.auditoria (negocio_id, accion, ip, creado_en) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'prueba_a', '203.0.113.5', now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'prueba_b', '203.0.113.6', now());

insert into public.consentimientos (negocio_id, titular_id, finalidad, version_politica, canal) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', gen_random_uuid(), 'reserva', 'v1', 'web'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', gen_random_uuid(), 'reserva', 'v1', 'web');

insert into public.whatsapp_numeros (phone_number_id, negocio_id) values
  ('111000111', 'aaaaaaaa-0000-0000-0000-00000000000a');

-- ───────────── Estructura ─────────────
select is_empty(
  $$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity$$,
  'Ninguna tabla de public sin RLS');

select is(
  (select activa from public.ia_configuracion where negocio_id = 'aaaaaaaa-0000-0000-0000-00000000000a'),
  false, 'Un negocio nuevo nace con la IA apagada');

select throws_ok(
  $$update public.ia_configuracion set activa = true where negocio_id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$,
  '23514', null, 'La IA no se activa sin evaluación ni autorización');

-- ───────────── anon: nada directo ─────────────
set local role anon;
select throws_ok($$select * from public.negocios$$,        '42501', null, 'anon no lee negocios');
select throws_ok($$select * from public.perfiles$$,        '42501', null, 'anon no lee perfiles');
select throws_ok($$select * from public.consentimientos$$, '42501', null, 'anon no lee consentimientos');
select throws_ok($$select public.mi_negocio()$$,          '42501', null, 'anon no ejecuta mi_negocio');
reset role;

-- ───────────── Recepción del negocio A ─────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);

select is((select public.mi_rol()), 'recepcion', 'Recepción conoce su rol');
select results_eq($$select id from public.negocios$$,
  $$values ('aaaaaaaa-0000-0000-0000-00000000000a'::uuid)$$, 'Recepción solo ve su negocio');
select is((select count(*) from public.perfiles), 1::bigint, 'Recepción solo ve su propio perfil');
select is((select count(*) from public.auditoria), 0::bigint, 'Recepción no ve la auditoría');
select is((select count(*) from public.consentimientos), 1::bigint, 'Recepción ve solo los consentimientos de su negocio');
select is((select count(*) from public.ia_configuracion), 0::bigint, 'Recepción no ve la configuración de IA');
select throws_ok($$insert into public.negocios (nombre, slug) values ('Intruso', 'intruso')$$,
  '42501', null, 'Recepción no crea negocios');
select throws_ok($$update public.perfiles set rol = 'gerencia'$$,
  '42501', null, 'Recepción no cambia su rol');
select throws_ok($$select public.registrar_auditoria('manual')$$,
  '42501', null, 'El navegador no escribe en la auditoría');
select throws_ok($$select * from public.whatsapp_numeros$$,
  '42501', null, 'Recepción no lee los números de WhatsApp');
select throws_ok($$select public.negocio_de_numero('111000111')$$,
  '42501', null, 'Recepción no resuelve números de WhatsApp');
reset role;

-- ───────────── Gerencia sin y con segundo factor ─────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select is((select public.mi_negocio()), null::uuid, 'Gerencia sin dos pasos no tiene negocio');
select is((select count(*) from public.negocios), 0::bigint, 'Gerencia sin dos pasos no ve nada');

select set_config('request.jwt.claims',
  '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select is((select count(*) from public.perfiles), 3::bigint, 'Gerencia con dos pasos ve los 3 perfiles de su negocio, activos o no');
select results_eq($$select accion from public.auditoria$$, $$values ('prueba_a')$$,
  'Gerencia ve solo la auditoría de su negocio');
select is((select count(*) from public.ia_configuracion), 1::bigint, 'Gerencia ve la configuración de IA de su negocio');
reset role;

-- ───────────── Otro negocio y perfil inactivo ─────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"b0000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}', true);
select results_eq($$select id from public.negocios$$,
  $$values ('bbbbbbbb-0000-0000-0000-00000000000b'::uuid)$$, 'Gerencia B solo ve el negocio B');
select is((select count(*) from public.consentimientos where negocio_id = 'aaaaaaaa-0000-0000-0000-00000000000a'),
  0::bigint, 'Gerencia B no ve nada del negocio A');

select set_config('request.jwt.claims',
  '{"sub":"a0000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal1"}', true);
select is((select public.mi_negocio()), null::uuid, 'Un perfil desactivado no tiene negocio');
reset role;

-- ───────────── Auditoría intocable ─────────────
select throws_ok($$update public.auditoria set accion = 'cambiada'$$,
  'P0001', 'La auditoría no se modifica ni se borra', 'La auditoría no se edita');
select throws_ok($$delete from public.auditoria$$,
  'P0001', 'La auditoría no se modifica ni se borra', 'La auditoría no se borra');
select throws_ok($$truncate public.auditoria$$,
  'P0001', 'La auditoría no se modifica ni se borra', 'La auditoría no se vacía');

-- ───────────── WhatsApp (solo servidor) ─────────────
set local role service_role;
select is((select public.negocio_de_numero('111000111')), 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid,
  'Un número registrado resuelve a su negocio');
select is((select public.negocio_de_numero('999')), null::uuid, 'Un número desconocido no resuelve a nada');
reset role;

select * from finish();
rollback;
