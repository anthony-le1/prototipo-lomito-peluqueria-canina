-- Datos ficticios para desarrollo local. No cargar datos reales de personas aquí.
insert into public.negocios (id, nombre, slug, direccion, zona_horaria)
values ('11111111-1111-1111-1111-111111111111', 'Lomito (demostración)', 'lomito-demo',
        'Quito, Ecuador', 'America/Guayaquil')
on conflict do nothing;

-- Usuarios ficticios para probar el acceso. SOLO desarrollo local: este seed no se aplica en la nube.
-- Contraseña de los tres: Lomito-Demo-2026   (gerencia crea su segundo paso en el primer ingreso)
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('22222222-2222-2222-2222-222222222201'::uuid, 'gerencia@lomito.test',  'Gerencia Demo',  'gerencia'),
      ('22222222-2222-2222-2222-222222222202'::uuid, 'recepcion@lomito.test', 'Recepción Demo', 'recepcion'),
      ('22222222-2222-2222-2222-222222222203'::uuid, 'peluquero@lomito.test', 'Peluquero Demo', 'peluquero')
    ) as t(id, correo, nombre, rol)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.correo,
      extensions.crypt('Lomito-Demo-2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')
    on conflict do nothing;

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.correo, 'email_verified', true),
      'email', now(), now(), now())
    on conflict do nothing;

    insert into public.perfiles (id, negocio_id, nombre, rol)
    values (u.id, '11111111-1111-1111-1111-111111111111', u.nombre, u.rol)
    on conflict do nothing;
  end loop;
end $$;

-- Servicios, extras y horario de ejemplo (precios del prototipo; ficticios).
do $$
declare
  n constant uuid := '11111111-1111-1111-1111-111111111111';
  s uuid;
  r record;
begin
  if exists (select 1 from public.servicios where negocio_id = n) then return; end if;

  for r in select * from (values
    ('Baño',         'bano',     'Incluye secado, cepillado y perfume.',              null,         18, 60, 1),
    ('Baño y corte', 'corte',    'El corte va con baño incluido.',                    null,         28, 100, 2),
    ('Consulta',     'consulta', 'Revisión completa con veterinario.',                null,         25, 30, 3),
    ('Osito',        'corte',    'Rizos parejos y ojos despejados.',                  'osito',      34, 100, 10),
    ('Schnauzer',    'corte',    'Barba, cejas y lomo bien marcados.',                'schnauzer',  32, 90, 11),
    ('Deslanado',    'corte',    'Menos pelo en casa, sin perder el largo.',          'deslanado',  30, 80, 12)
  ) as t(nombre, tipo, descripcion, imagen, precio, minutos, orden)
  loop
    insert into public.servicios (negocio_id, nombre, tipo, descripcion, imagen, precio_base, duracion_min, orden)
    values (n, r.nombre, r.tipo, r.descripcion, r.imagen, r.precio, r.minutos, r.orden) returning id into s;
    if r.tipo <> 'consulta' then
      insert into public.servicio_tamanos (negocio_id, servicio_id, tamano, recargo, minutos_extra) values
        (n, s, 'pequeno', 0, 0), (n, s, 'mediano', 6, 20), (n, s, 'grande', 12, 40);
    end if;
  end loop;

  insert into public.extras (negocio_id, nombre, precio, minutos) values
    (n, 'Uñas', 4, 10), (n, 'Oídos', 3, 5), (n, 'Dientes', 6, 10), (n, 'Desenredado', 8, 25);

  insert into public.horario_atencion (negocio_id, dia_semana, abre, cierra)
  select n, d, case when d = 0 then null else time '09:00' end, case when d = 0 then null else time '19:00' end
  from generate_series(0, 6) d;
end $$;

-- Profesionales de ejemplo (ficticios). Ana es el usuario peluquero@lomito.test.
insert into public.profesionales (negocio_id, perfil_id, nombre, tipo)
select '11111111-1111-1111-1111-111111111111', v.perfil, v.nombre, v.tipo
from (values
  ('22222222-2222-2222-2222-222222222203'::uuid, 'Ana', 'peluquero'),
  (null::uuid, 'Luis', 'peluquero'),
  (null::uuid, 'Dra. Rocío', 'veterinario')
) as v(perfil, nombre, tipo)
where not exists (select 1 from public.profesionales where negocio_id = '11111111-1111-1111-1111-111111111111');

-- Número de WhatsApp de demostración (ficticio) asociado al negocio demo.
insert into public.whatsapp_numeros (phone_number_id, negocio_id)
values ('demo-numero-0001', '11111111-1111-1111-1111-111111111111')
on conflict do nothing;
