-- Pruebas de la S6: el negocio sale del número, un mensaje repetido no se duplica,
-- las emergencias pasan a una persona y los recordatorios respetan el permiso.
begin;
select plan(17);

alter table public.visita_eventos disable trigger visita_eventos_sin_cambios;
delete from public.avisos; delete from public.visita_eventos; delete from public.visitas;
delete from public.cita_extras; delete from public.citas; delete from public.consentimientos;
delete from public.recordatorios_vacuna; delete from public.vacunas; delete from public.pesos;
delete from public.enlaces_carnet; delete from public.mascotas; delete from public.duenos;
delete from public.mensajes; delete from public.conversaciones; delete from public.whatsapp_numeros;

insert into public.negocios (id, nombre, slug) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Negocio A', 'negocio-a'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'Negocio B', 'negocio-b');
insert into public.whatsapp_numeros (phone_number_id, negocio_id) values
  ('numero-a', 'aaaaaaaa-0000-0000-0000-00000000000a'), ('numero-b', 'bbbbbbbb-0000-0000-0000-00000000000b');
insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'r-a@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'p-a@prueba.invalid'),
  ('b0000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'r-b@prueba.invalid');
insert into public.perfiles (id, negocio_id, nombre, rol) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Recepción A', 'recepcion'),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Peluquero A', 'peluquero'),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-00000000000b', 'Recepción B', 'recepcion');

-- Mensajes
create temp table r1 as select * from public.registrar_mensaje_entrante('numero-a', '593991110001', 'wamid.1', 'hola');
select is((select o_negocio from r1), 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid, 'El negocio sale del número que recibió el mensaje');
select ok((select o_nuevo from r1), 'El primer mensaje es nuevo');
select is((select count(*) from public.registrar_mensaje_entrante('numero-a', '593991110001', 'wamid.1', 'hola')) , 1::bigint, 'El mensaje repetido responde');
select is((select count(*) from public.mensajes), 1::bigint, 'El mensaje repetido no crea otro registro');
select is((select count(*) from public.registrar_mensaje_entrante('numero-desconocido', '593991110001', 'wamid.2', 'hola')), 0::bigint, 'Un número desconocido se ignora');
select is((select count(*) from public.conversaciones), 1::bigint, 'Y no crea conversación');
create temp table r2 as select * from public.registrar_mensaje_entrante('numero-b', '593991110001', 'wamid.3', 'hola');
select is((select count(*) from public.conversaciones), 2::bigint, 'El mismo contacto en otro negocio es otra conversación');

-- Respuestas y emergencias
select lives_ok($$select public.registrar_respuesta((select o_conversacion from r1), 'Esto parece una emergencia', 'emergencia')$$, 'Se registra una respuesta con pase a persona');
select is((select estado from public.conversaciones where id = (select o_conversacion from r1)), 'humano', 'La conversación pasa a una persona');
select is((select o_estado from public.registrar_mensaje_entrante('numero-a', '593991110001', 'wamid.4', 'ayuda')), 'humano', 'El siguiente mensaje sabe que ya la atiende una persona');

-- Permisos
set local role anon;
select throws_ok($$select * from public.registrar_mensaje_entrante('numero-a', '593991110001', 'wamid.9', 'x')$$, '42501', null, 'El navegador no registra mensajes');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select is((select count(*) from public.conversaciones) + (select count(*) from public.mensajes), 0::bigint, 'El peluquero no ve conversaciones');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}', true);
select is((select count(*) from public.conversaciones), 1::bigint, 'Recepción solo ve las conversaciones de su negocio');
select throws_ok($$select public.devolver_a_asistente((select id from public.conversaciones where estado = 'humano'))$$, 'P0002', null, 'Otro negocio no puede devolver una conversación ajena');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select lives_ok($$select public.devolver_a_asistente((select id from public.conversaciones where estado = 'humano'))$$, 'Recepción devuelve la conversación al asistente');
reset role;

-- Recordatorios de vacunas: solo con permiso de avisos
insert into public.duenos (id, negocio_id, nombre, celular) values
  ('d0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Con permiso', '0991110001'),
  ('d0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Sin permiso', '0991110002');
insert into public.mascotas (id, negocio_id, dueno_id, nombre, tamano) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-000000000001', 'Lola', 'mediano'),
  ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-000000000002', 'Bruno', 'mediano');
insert into public.consentimientos (negocio_id, titular_id, finalidad, version_politica, canal)
  values ('aaaaaaaa-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-000000000001', 'avisos', 'v1', 'web');
insert into public.vacunas (negocio_id, mascota_id, nombre, aplicada_en, proxima_en) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 'Rabia', current_date - 340, current_date + 10),
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000002', 'Rabia', current_date - 340, current_date + 10);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select is((select mascota from public.vacunas_por_recordar()), 'Lola', 'Solo se recuerda a quien aceptó avisos');
select public.marcar_recordatorio_enviado((select vacuna_id from public.vacunas_por_recordar()));
select is((select count(*) from public.vacunas_por_recordar()), 0::bigint, 'El recordatorio sale una sola vez');
reset role;

select * from finish();
rollback;
