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
