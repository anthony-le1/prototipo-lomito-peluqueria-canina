-- Pruebas de la S5: el enlace del carnet vence, se revoca y no muestra al dueño.
begin;
select plan(17);

alter table public.visita_eventos disable trigger visita_eventos_sin_cambios;
delete from public.avisos; delete from public.visita_eventos; delete from public.visitas;
delete from public.cita_extras; delete from public.citas; delete from public.consentimientos;
delete from public.vacunas; delete from public.pesos; delete from public.enlaces_carnet;
delete from public.mascotas; delete from public.duenos;

insert into public.negocios (id, nombre, slug) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Negocio A', 'negocio-a'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'Negocio B', 'negocio-b');
insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'r-a@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'v-a@prueba.invalid'),
  ('a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'p-a@prueba.invalid'),
  ('b0000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'v-b@prueba.invalid');
insert into public.perfiles (id, negocio_id, nombre, rol) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Recepción A', 'recepcion'),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Vet A', 'veterinario'),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Peluquero A', 'peluquero'),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-00000000000b', 'Vet B', 'veterinario');
insert into public.duenos (id, negocio_id, nombre, celular) values
  ('d0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Dueña Secreta', '0991110001');
insert into public.mascotas (id, negocio_id, dueno_id, nombre, raza, tamano) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-000000000001', 'Lola', 'Mestiza', 'mediano');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}', true);
select lives_ok($$select public.registrar_vacuna('c0000000-0000-0000-0000-000000000001', 'Rabia', current_date - 30, current_date + 335)$$, 'El veterinario registra una vacuna');
select throws_ok($$select public.registrar_vacuna('c0000000-0000-0000-0000-000000000001', 'Rabia', current_date + 1, null)$$, '23514', null, 'No se registra una vacuna con fecha futura');
select lives_ok($$select public.registrar_peso('c0000000-0000-0000-0000-000000000001', 12.4)$$, 'Se registra el peso');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$select public.registrar_vacuna('c0000000-0000-0000-0000-000000000001', 'Rabia', current_date, null)$$, '42501', null, 'El peluquero no registra vacunas');
select throws_ok($$select public.crear_enlace_carnet('c0000000-0000-0000-0000-000000000001')$$, '42501', null, 'El peluquero no crea enlaces');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
create temp table t as select public.crear_enlace_carnet('c0000000-0000-0000-0000-000000000001', 7) as token;
grant all on t to public;
select ok(length((select token from t)) >= 30, 'Recepción crea un enlace con token largo');
select throws_ok($$select token_hash from public.enlaces_carnet$$, '42501', null, 'Nadie del panel puede leer el hash del enlace');
reset role;
select is((select count(*) from public.enlaces_carnet where token_hash = (select token from t)), 0::bigint, 'El token no se guarda tal cual');

select is(public.ver_carnet('esto-no-existe-esto-no-existe-xx'), null, 'Un token inventado no abre nada');
select is((public.ver_carnet((select token from t))->'mascota'->>'nombre'), 'Lola', 'El enlace abre el carnet de la mascota');
select is(jsonb_array_length(public.ver_carnet((select token from t))->'vacunas'), 1, 'El carnet trae la vacuna');
select ok(position('Secreta' in public.ver_carnet((select token from t))::text) = 0
          and position('0991110001' in public.ver_carnet((select token from t))::text) = 0, 'El carnet no incluye datos del dueño');

update public.enlaces_carnet set expira_en = now() - interval '1 second';
select is(public.ver_carnet((select token from t)), null, 'Un enlace vencido deja de abrir');
update public.enlaces_carnet set expira_en = now() + interval '1 day';
select isnt(public.ver_carnet((select token from t)), null, 'Con vigencia vuelve a abrir');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}', true);
select lives_ok($$select public.revocar_enlace_carnet((select id from public.enlaces_carnet limit 1))$$, 'Recepción revoca el enlace');
reset role;
select is(public.ver_carnet((select token from t)), null, 'Un enlace revocado deja de abrir');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}', true);
select is((select count(*) from public.vacunas) + (select count(*) from public.pesos), 0::bigint, 'Otro negocio no ve vacunas ni pesos');
reset role;

select * from finish();
rollback;
