-- Pruebas de la S2: servicios, precios, horario y vistas públicas.
begin;
select plan(14);

insert into public.negocios (id, nombre, slug) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Negocio A', 'negocio-a'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'Negocio B', 'negocio-b');
insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'g-a@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'r-a@prueba.invalid'),
  ('b0000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'g-b@prueba.invalid');
insert into public.perfiles (id, negocio_id, nombre, rol) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'G A', 'gerencia'),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'R A', 'recepcion'),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-00000000000b', 'G B', 'gerencia');

-- Recepción lee pero no escribe
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$select public.guardar_servicio(null, 'Baño', 'bano', null, null, 18, 60, true, true, 0, '[]')$$,
  '42501', null, 'Recepción no crea servicios');
select throws_ok($$insert into public.servicios (negocio_id, nombre, tipo, precio_base, duracion_min)
  values ('aaaaaaaa-0000-0000-0000-00000000000a', 'X', 'bano', 1, 10)$$, '42501', null, 'Nadie escribe la tabla directamente');
reset role;

-- Gerencia A crea y edita
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
create temp table res (id uuid);
grant all on res to authenticated;
insert into res select public.guardar_servicio(null, 'Baño', 'bano', 'Con secado', null, 18, 60, true, true, 1,
  '[{"tamano":"pequeno","recargo":0,"minutos_extra":0},{"tamano":"grande","recargo":12,"minutos_extra":40}]');
select is((select count(*) from public.servicio_tamanos), 2::bigint, 'Se guardan los recargos por tamaño');
select lives_ok($$select public.guardar_servicio((select id from res), 'Baño', 'bano', 'Con secado', null, 20, 60, true, true, 1,
  '[{"tamano":"grande","recargo":14,"minutos_extra":40}]')$$, 'Gerencia edita el precio');
select is((select recargo from public.servicio_tamanos where tamano = 'grande'), 14.00::numeric, 'El recargo nuevo reemplaza al anterior');
select is((select detalle ->> 'precio_anterior' from public.auditoria where accion = 'servicio_editado'), '18.00',
  'El cambio de precio queda en la auditoría con el valor anterior');
select throws_ok($$select public.guardar_servicio(null, 'Malo', 'bano', null, null, -5, 60, true, true, 0, '[]')$$,
  '23514', null, 'No se aceptan precios negativos');
select throws_ok($$select public.guardar_horario(1::smallint, '19:00', '09:00')$$, '23514', null, 'El horario debe abrir antes de cerrar');
select lives_ok($$select public.guardar_horario(1::smallint, '09:00', '19:00')$$, 'Gerencia guarda el horario');
reset role;

-- Otro negocio no ve ni toca lo ajeno
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}', true);
select is((select count(*) from public.servicios), 0::bigint, 'El negocio B no ve los servicios del A');
select throws_ok($$select public.guardar_servicio((select id from res), 'Robado', 'bano', null, null, 1, 10, true, true, 0, '[]')$$,
  'P0002', null, 'El negocio B no edita servicios del A');
reset role;

-- Vistas públicas
set local role anon;
select is((select count(*) from public.web_servicios where negocio = 'negocio-a'), 1::bigint, 'anon ve los servicios públicos por la vista');
select throws_ok($$select * from public.servicios$$, '42501', null, 'anon no lee la tabla de servicios');
select ok(not exists (select 1 from information_schema.columns
  where table_name = 'web_servicios' and column_name in ('negocio_id', 'creado_en')), 'La vista no expone el id del negocio');
reset role;

select * from finish();
rollback;
