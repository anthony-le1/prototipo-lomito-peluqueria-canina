-- Plazos de conservación: IP de abusos 7 días, IP de auditoría 90 días.
begin;
select plan(6);

insert into public.negocios (id, nombre, slug) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Negocio A', 'negocio-a');

insert into public.intentos_login (clave_hash, ip, exitoso, creado_en) values
  ('hash-viejo',  '203.0.113.1', false, now() - interval '8 days'),
  ('hash-reciente', '203.0.113.2', false, now() - interval '1 day');

insert into public.limites_peticiones (clave_hash, ventana) values
  ('hash-viejo',  now() - interval '8 days'),
  ('hash-reciente', now() - interval '1 day');

insert into public.auditoria (negocio_id, accion, ip, creado_en) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'vieja',    '203.0.113.3', now() - interval '91 days'),
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'reciente', '203.0.113.4', now() - interval '10 days');

select public.limpiar_datos_vencidos();

select is((select count(*) from public.intentos_login where clave_hash = 'hash-viejo'), 0::bigint,
  'Se borran los intentos de acceso de más de 7 días');
select is((select count(*) from public.intentos_login where clave_hash = 'hash-reciente'), 1::bigint,
  'Se conservan los intentos recientes');
select is((select count(*) from public.limites_peticiones where clave_hash = 'hash-viejo'), 0::bigint,
  'Se borran los límites de más de 7 días');
select is((select ip from public.auditoria where accion = 'vieja'), null::inet,
  'Se borra la IP de la auditoría tras 90 días');
select is((select accion from public.auditoria where accion = 'vieja'), 'vieja',
  'El registro de auditoría sigue existiendo');
select is((select ip from public.auditoria where accion = 'reciente'), '203.0.113.4'::inet,
  'La IP reciente se conserva');

select * from finish();
rollback;
