-- Pruebas de la S4: el tablero solo avanza, los eventos no se editan y el aviso sale una vez.
begin;
select plan(17);

-- Los eventos no se pueden borrar; solo para limpiar el entorno de prueba se apaga el trigger (se deshace al final)
alter table public.visita_eventos disable trigger visita_eventos_sin_cambios;
delete from public.avisos; delete from public.visita_eventos; delete from public.visitas;
delete from public.cita_extras; delete from public.citas; delete from public.consentimientos;
delete from public.mascotas; delete from public.duenos;
alter table public.visita_eventos enable trigger visita_eventos_sin_cambios;

insert into public.negocios (id, nombre, slug) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Negocio A', 'negocio-a'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'Negocio B', 'negocio-b');
insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'r-a@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'p-a@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'q-a@prueba.invalid'),
  ('b0000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'r-b@prueba.invalid');
insert into public.perfiles (id, negocio_id, nombre, rol) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Recepción A', 'recepcion'),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Peluquero A', 'peluquero'),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Peluquero Q', 'peluquero'),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-00000000000b', 'Recepción B', 'recepcion');
insert into public.servicios (id, negocio_id, nombre, tipo, precio_base, duracion_min) values
  ('5e000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Baño', 'bano', 20, 60);
insert into public.profesionales (id, negocio_id, perfil_id, nombre, tipo) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'Ana', 'peluquero'),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'Quique', 'peluquero');
insert into public.duenos (id, negocio_id, nombre, celular) values
  ('d0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Dueña Uno', '0991110001'),
  ('d0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Dueño Dos', '0991110002');
insert into public.mascotas (id, negocio_id, dueno_id, nombre, tamano) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-000000000001', 'Lola', 'mediano'),
  ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-000000000002', 'Bruno', 'mediano');
insert into public.consentimientos (negocio_id, titular_id, finalidad, version_politica, canal)
  values ('aaaaaaaa-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-000000000001', 'avisos', 'v1', 'web');
insert into public.citas (id, negocio_id, mascota_id, profesional_id, servicio_id, tamano, periodo, total, estado, origen) values
  ('ca000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001',
   'f0000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', 'mediano', tstzrange(now(), now() + interval '1 hour'), 20, 'confirmada', 'panel'),
  ('ca000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000002',
   'f0000000-0000-0000-0000-000000000002', '5e000000-0000-0000-0000-000000000001', 'mediano', tstzrange(now() + interval '2 hours', now() + interval '3 hours'), 20, 'confirmada', 'panel');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
create temp table v as select
  public.iniciar_visita('ca000000-0000-0000-0000-000000000001') as v1,
  public.iniciar_visita('ca000000-0000-0000-0000-000000000002') as v2;
select ok((select v1 from v) is not null, 'Recepción recibe a la mascota');
select throws_ok($$select public.iniciar_visita('ca000000-0000-0000-0000-000000000001')$$, '22023', null, 'No se recibe dos veces la misma cita');
select throws_ok($$select public.avanzar_visita((select v1 from v), 'lista')$$, '22023', null, 'No se puede saltar un paso');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$select public.avanzar_visita((select v1 from v), 'en_proceso')$$, '42501', null, 'Un peluquero no mueve la visita de otra persona');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select lives_ok($$select public.avanzar_visita((select v1 from v), 'en_proceso')$$, 'El peluquero inicia su visita');
select lives_ok($$select public.avanzar_visita((select v1 from v), 'lista')$$, 'El peluquero la deja lista');
select throws_ok($$select public.avanzar_visita((select v1 from v), 'entregada')$$, '42501', null, 'El peluquero no entrega');
select is((select count(*) from public.avisos), 0::bigint, 'El peluquero no ve la cola de avisos');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select is((select count(*) from public.avisos where estado = 'pendiente'), 1::bigint, 'Quedó un aviso pendiente (la dueña lo aceptó)');
select is((select celular from public.avisos_pendientes()), '0991110001', 'El aviso trae el celular solo para recepción');
select lives_ok($$select public.marcar_aviso_enviado((select aviso_id from public.avisos_pendientes()))$$, 'Se marca enviado');
select lives_ok($$select public.avanzar_visita((select v1 from v), 'entregada')$$, 'Recepción entrega');
select is((select estado from public.citas where id = 'ca000000-0000-0000-0000-000000000001'), 'atendida', 'La cita queda atendida');

-- Sin consentimiento de avisos no se crea aviso
select lives_ok($$select public.avanzar_visita((select v2 from v), 'en_proceso'); select public.avanzar_visita((select v2 from v), 'lista')$$, 'La segunda visita llega a lista');
select is((select count(*) from public.avisos), 1::bigint, 'Sin consentimiento no hay aviso');

reset role;
select throws_ok($$update public.visita_eventos set estado = 'espera'$$, '42501', null, 'Los eventos no se editan');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}', true);
select is((select count(*) from public.visitas) + (select count(*) from public.visita_eventos) + (select count(*) from public.avisos), 0::bigint, 'Otro negocio no ve nada del tablero');
reset role;

select * from finish();
rollback;
