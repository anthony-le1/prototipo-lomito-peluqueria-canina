-- Pruebas de la S3: la regla principal, reservas, estados y permisos.
begin;
select plan(23);

-- Aislamiento: la prueba no depende de datos del seed ni de otras pruebas (todo se deshace)
alter table public.visita_eventos disable trigger visita_eventos_sin_cambios;
delete from public.avisos;
delete from public.visita_eventos;
delete from public.visitas;
delete from public.cita_extras;
delete from public.citas;
delete from public.consentimientos;
delete from public.mascotas;
delete from public.duenos;

insert into public.negocios (id, nombre, slug) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Negocio A', 'negocio-a'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'Negocio B', 'negocio-b');
insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'r-a@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'p-a@prueba.invalid'),
  ('b0000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'r-b@prueba.invalid');
insert into public.perfiles (id, negocio_id, nombre, rol) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Recepción A', 'recepcion'),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Peluquero A', 'peluquero'),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-00000000000b', 'Recepción B', 'recepcion');

insert into public.horario_atencion (negocio_id, dia_semana, abre, cierra)
  select 'aaaaaaaa-0000-0000-0000-00000000000a', d, time '08:00', time '20:00' from generate_series(0, 6) d;
insert into public.servicios (id, negocio_id, nombre, tipo, precio_base, duracion_min) values
  ('5e000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Baño', 'bano', 20, 60);
insert into public.servicio_tamanos (negocio_id, servicio_id, tamano, recargo, minutos_extra) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-000000000001', 'mediano', 5, 30);
insert into public.extras (id, negocio_id, nombre, precio, minutos) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Uñas', 3, 10);
insert into public.profesionales (id, negocio_id, perfil_id, nombre, tipo) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'Ana', 'peluquero'),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', null, 'Luis', 'peluquero');

create temp table ctx as select
  (now() at time zone 'America/Guayaquil')::date + 1 as manana,
  ((now() at time zone 'America/Guayaquil')::date + 1 + time '10:00') at time zone 'America/Guayaquil' as diez,
  ((now() at time zone 'America/Guayaquil')::date + 1 + time '10:30') at time zone 'America/Guayaquil' as diez30;
grant all on ctx to authenticated;

-- Los 3 llamados de abajo reservan Baño mediano + Uñas = 60 + 30 + 10 = 100 min
select is((select count(*) from public.slots_libres('aaaaaaaa-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-000000000001',
  'mediano', array['e0000000-0000-0000-0000-000000000001']::uuid[], (select manana from ctx)) where inicio = (select diez from ctx)),
  2::bigint, 'A las 10:00 hay dos profesionales libres');

select ok(public.reservar_turno_web('negocio-a', '5e000000-0000-0000-0000-000000000001', 'mediano',
  array['e0000000-0000-0000-0000-000000000001']::uuid[], (select diez from ctx), 'Marcela Prueba', '0991112222', 'm@prueba.invalid', 'Lola', null, true, 'v1') is not null,
  'La primera reserva entra');
select is((select total from public.citas where origen = 'web' order by creado_en limit 1), 28.00::numeric,
  'El total suma base, recargo por tamaño y extras (20 + 5 + 3)');
select is((select upper(periodo) - lower(periodo) from public.citas limit 1), interval '100 minutes',
  'La duración suma servicio, tamaño y extras');

select ok(public.reservar_turno_web('negocio-a', '5e000000-0000-0000-0000-000000000001', 'mediano',
  array['e0000000-0000-0000-0000-000000000001']::uuid[], (select diez from ctx), 'Diego Prueba', '0993334444', null, 'Bruno', null, false, 'v1') is not null,
  'La segunda reserva del mismo turno entra con el otro profesional');
select is((select count(distinct profesional_id) from public.citas), 2::bigint, 'Cada cita tiene un profesional distinto');
select throws_ok($$select public.reservar_turno_web('negocio-a', '5e000000-0000-0000-0000-000000000001', 'mediano',
  array['e0000000-0000-0000-0000-000000000001']::uuid[], (select diez from ctx), 'Elena Prueba', '0995556666', null, 'Coco', null, false, 'v1')$$,
  'LT001', null, 'La tercera reserva del mismo turno no entra');
select throws_ok($$select public.reservar_turno_web('negocio-a', '5e000000-0000-0000-0000-000000000001', 'mediano',
  array['e0000000-0000-0000-0000-000000000001']::uuid[], (select diez30 from ctx), 'Marcela Prueba', '0991112222', null, 'Lola', null, false, 'v1')$$,
  'LT001', null, 'Una mascota no puede estar en dos turnos a la vez');
select throws_ok($$insert into public.citas (negocio_id, mascota_id, profesional_id, servicio_id, tamano, periodo, total, origen)
  select negocio_id, mascota_id, profesional_id, servicio_id, tamano, periodo, 1, 'panel' from public.citas limit 1$$,
  '23P01', null, 'La base rechaza un cruce aunque se salten las funciones');

select is((select count(*) from public.duenos), 2::bigint, 'Los dueños se reutilizan por celular');
select is((select count(*) from public.consentimientos where finalidad = 'reserva'), 2::bigint, 'Cada reserva guarda su consentimiento');
select is((select count(*) from public.consentimientos where finalidad = 'avisos'), 1::bigint, 'Los avisos solo se registran si la persona los aceptó');
select throws_ok($$select public.reservar_turno_web('negocio-a', '5e000000-0000-0000-0000-000000000001', 'mediano', '{}', (select diez from ctx), 'X', '12', null, 'Y', null, false, 'v1')$$,
  '22023', null, 'Un celular inválido se rechaza');

-- Cancelar libera el turno; el precio de la cita no cambia si cambia el extra
update public.citas set estado = 'cancelada' where mascota_id = (select id from public.mascotas where nombre = 'Bruno');
update public.extras set precio = 99;
select is((select precio from public.cita_extras limit 1), 3.00::numeric, 'El precio del extra queda copiado en la cita');
select throws_ok($$select * from public.slots_libres('aaaaaaaa-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-000000000001',
  'pequeno', '{}', (select manana from ctx))$$, '22023', null, 'Un tamaño sin tarifa para el servicio se rechaza');

insert into public.excepciones_horario (negocio_id, fecha, motivo) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', (select manana from ctx), 'Feriado de prueba');
select is((select count(*) from public.turnos_disponibles_web('negocio-a', '5e000000-0000-0000-0000-000000000001', 'mediano', '{}', (select manana from ctx))),
  0::bigint, 'Un día cerrado por excepción no ofrece turnos');

select is(public.limitar_peticion('k', 3, 60) and public.limitar_peticion('k', 3, 60) and public.limitar_peticion('k', 3, 60), true, 'Tres peticiones entran');
select is(public.limitar_peticion('k', 3, 60), false, 'La cuarta se limita');

-- Permisos
set local role anon;
select throws_ok($$select public.reservar_turno_web('negocio-a', null, null, null, now(), 'a', '1', null, 'b', null, false, 'v1')$$,
  '42501', null, 'El navegador sin sesión no reserva directo en la base');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select is((select count(*) from public.citas), 1::bigint, 'El peluquero ve solo sus turnos');
select is((select count(*) from public.duenos), 0::bigint, 'El peluquero no ve datos de los dueños');
select throws_ok($$select public.cambiar_estado_cita((select id from public.citas limit 1), 'confirmada')$$, '42501', null, 'El peluquero no cambia estados de citas');

select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}', true);
select is((select count(*) from public.citas) + (select count(*) from public.mascotas), 0::bigint, 'Otro negocio no ve nada de la agenda');
reset role;

select * from finish();
rollback;
