-- Lomito · carnet digital y vacunas (fase S5)
-- El dueño abre su carnet con un enlace secreto. Del enlace solo se guarda su hash,
-- vence y se puede revocar. El carnet muestra a la mascota, nunca los datos del dueño.

create table public.vacunas (
  id           uuid primary key default gen_random_uuid(),
  negocio_id   uuid not null references public.negocios (id),
  mascota_id   uuid not null,
  nombre       text not null check (length(btrim(nombre)) between 1 and 80),
  aplicada_en  date not null check (aplicada_en <= current_date),
  proxima_en   date,
  registrada_por uuid references auth.users (id),
  creado_en    timestamptz not null default now(),
  check (proxima_en is null or proxima_en > aplicada_en),
  foreign key (mascota_id, negocio_id) references public.mascotas (id, negocio_id)
);
create index vacunas_mascota on public.vacunas (negocio_id, mascota_id, aplicada_en desc);
create index vacunas_proximas on public.vacunas (negocio_id, proxima_en);
alter table public.vacunas enable row level security;

create table public.pesos (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id),
  mascota_id  uuid not null,
  kg          numeric(5, 2) not null check (kg > 0 and kg < 150),
  medido_en   date not null default current_date check (medido_en <= current_date),
  registrado_por uuid references auth.users (id),
  creado_en   timestamptz not null default now(),
  foreign key (mascota_id, negocio_id) references public.mascotas (id, negocio_id)
);
create index pesos_mascota on public.pesos (negocio_id, mascota_id, medido_en desc);
alter table public.pesos enable row level security;

create table public.enlaces_carnet (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id),
  mascota_id  uuid not null,
  token_hash  text not null unique,
  expira_en   timestamptz not null,
  revocado_en timestamptz,
  creado_por  uuid references auth.users (id),
  creado_en   timestamptz not null default now(),
  foreign key (mascota_id, negocio_id) references public.mascotas (id, negocio_id)
);
create index enlaces_carnet_mascota on public.enlaces_carnet (negocio_id, mascota_id);
alter table public.enlaces_carnet enable row level security;

-- ───────────────────────────── Lectura ─────────────────────────────
create policy vacunas_lectura on public.vacunas for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));
create policy pesos_lectura on public.pesos for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));
-- El hash del enlace no es secreto útil, pero solo quien lo administra lo ve
create policy enlaces_lectura on public.enlaces_carnet for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) in ('recepcion', 'gerencia'));
grant select on public.vacunas, public.pesos to authenticated;
grant select (id, negocio_id, mascota_id, expira_en, revocado_en, creado_en) on public.enlaces_carnet to authenticated;

-- ───────────────────────────── Escritura ─────────────────────────────
create function public.registrar_vacuna(p_mascota uuid, p_nombre text, p_aplicada date, p_proxima date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['veterinario', 'gerencia']); v_id uuid;
begin
  if not exists (select 1 from public.mascotas where id = p_mascota and negocio_id = v_negocio) then
    raise exception 'Mascota no encontrada' using errcode = 'P0002'; end if;
  insert into public.vacunas (negocio_id, mascota_id, nombre, aplicada_en, proxima_en, registrada_por)
  values (v_negocio, p_mascota, btrim(p_nombre), p_aplicada, p_proxima, (select auth.uid())) returning id into v_id;
  perform public.registrar_auditoria('vacuna_registrada', 'vacunas', v_id);
  return v_id;
end $$;
revoke all on function public.registrar_vacuna(uuid, text, date, date) from public, anon;
grant execute on function public.registrar_vacuna(uuid, text, date, date) to authenticated;

create function public.registrar_peso(p_mascota uuid, p_kg numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'peluquero', 'veterinario', 'gerencia']); v_id uuid;
begin
  if not exists (select 1 from public.mascotas where id = p_mascota and negocio_id = v_negocio) then
    raise exception 'Mascota no encontrada' using errcode = 'P0002'; end if;
  insert into public.pesos (negocio_id, mascota_id, kg, registrado_por)
  values (v_negocio, p_mascota, p_kg, (select auth.uid())) returning id into v_id;
  perform public.registrar_auditoria('peso_registrado', 'pesos', v_id);
  return v_id;
end $$;
revoke all on function public.registrar_peso(uuid, numeric) from public, anon;
grant execute on function public.registrar_peso(uuid, numeric) to authenticated;

-- Crea el enlace y devuelve el token UNA sola vez; en la base queda solo su hash.
create function public.crear_enlace_carnet(p_mascota uuid, p_dias integer default 30) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
  v_token text; v_id uuid;
begin
  if p_dias not between 1 and 90 then raise exception 'La vigencia va de 1 a 90 días' using errcode = '22023'; end if;
  if not exists (select 1 from public.mascotas where id = p_mascota and negocio_id = v_negocio) then
    raise exception 'Mascota no encontrada' using errcode = 'P0002'; end if;
  v_token := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
  insert into public.enlaces_carnet (negocio_id, mascota_id, token_hash, expira_en, creado_por)
  values (v_negocio, p_mascota, encode(extensions.digest(v_token, 'sha256'), 'hex'),
          now() + make_interval(days => p_dias), (select auth.uid())) returning id into v_id;
  perform public.registrar_auditoria('carnet_enlace_creado', 'enlaces_carnet', v_id);
  return v_token;
end $$;
revoke all on function public.crear_enlace_carnet(uuid, integer) from public, anon;
grant execute on function public.crear_enlace_carnet(uuid, integer) to authenticated;

create function public.revocar_enlace_carnet(p_enlace uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
begin
  update public.enlaces_carnet set revocado_en = now()
   where id = p_enlace and negocio_id = v_negocio and revocado_en is null;
  if not found then raise exception 'Enlace no encontrado' using errcode = 'P0002'; end if;
  perform public.registrar_auditoria('carnet_enlace_revocado', 'enlaces_carnet', p_enlace);
end $$;
revoke all on function public.revocar_enlace_carnet(uuid) from public, anon;
grant execute on function public.revocar_enlace_carnet(uuid) to authenticated;

-- Lectura pública por token. Solo el servidor (service_role). Si el enlace no existe,
-- venció o fue revocado, responde lo mismo: nada. Nunca devuelve datos del dueño.
create function public.ver_carnet(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e record; m record; v_resultado jsonb;
begin
  if p_token is null or length(p_token) not between 20 and 80 then return null; end if;
  select * into e from public.enlaces_carnet
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and revocado_en is null and expira_en > now();
  if not found then return null; end if;
  select nombre, raza, tamano, nacimiento, alergias into m from public.mascotas where id = e.mascota_id;
  select jsonb_build_object(
    'negocio', (select nombre from public.negocios where id = e.negocio_id),
    'mascota', jsonb_build_object('nombre', m.nombre, 'raza', m.raza, 'tamano', m.tamano,
                                  'nacimiento', m.nacimiento, 'alergias', m.alergias),
    'vacunas', coalesce((select jsonb_agg(jsonb_build_object('nombre', v.nombre, 'aplicada_en', v.aplicada_en,
                           'proxima_en', v.proxima_en) order by v.aplicada_en desc)
                         from public.vacunas v where v.mascota_id = e.mascota_id), '[]'::jsonb),
    'pesos', coalesce((select jsonb_agg(jsonb_build_object('kg', p.kg, 'medido_en', p.medido_en) order by p.medido_en desc)
                       from public.pesos p where p.mascota_id = e.mascota_id), '[]'::jsonb),
    'vence', e.expira_en)
  into v_resultado;
  perform public.auditar(e.negocio_id, null, 'carnet_visto', 'enlaces_carnet', e.id);
  return v_resultado;
end $$;
revoke all on function public.ver_carnet(text) from public, anon, authenticated;
grant execute on function public.ver_carnet(text) to service_role;
