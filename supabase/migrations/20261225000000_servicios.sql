-- Lomito · servicios, precios por tamaño y horario (fase S2)
-- El precio que ve la web sale de aquí: se edita en el panel y llega por las vistas web_*.

-- Ayuda interna: exige uno de los roles y devuelve el negocio de la sesión.
create function public.exigir_rol(p_roles text[]) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_negocio uuid := public.mi_negocio();
begin
  if v_negocio is null or not (public.mi_rol() = any (p_roles)) then
    raise exception 'Sin permiso para esta acción' using errcode = '42501';
  end if;
  return v_negocio;
end $$;
revoke all on function public.exigir_rol(text[]) from public, anon, authenticated;

-- ───────────────────────────── servicios ─────────────────────────────
create table public.servicios (
  id            uuid primary key default gen_random_uuid(),
  negocio_id    uuid not null references public.negocios (id),
  nombre        text not null check (length(btrim(nombre)) between 1 and 80),
  tipo          text not null check (tipo in ('bano', 'corte', 'consulta')),
  descripcion   text check (length(descripcion) <= 300),
  imagen        text check (imagen is null or imagen ~ '^[a-z0-9-]+$'),
  precio_base   numeric(10, 2) not null check (precio_base >= 0 and precio_base < 10000),
  duracion_min  integer not null check (duracion_min between 5 and 600),
  visible_en_web boolean not null default true,
  activo        boolean not null default true,
  orden         integer not null default 0,
  creado_en     timestamptz not null default now(),
  unique (id, negocio_id)
);
create index servicios_negocio_idx on public.servicios (negocio_id, orden);
alter table public.servicios enable row level security;

create table public.servicio_tamanos (
  id            uuid primary key default gen_random_uuid(),
  negocio_id    uuid not null references public.negocios (id),
  servicio_id   uuid not null,
  tamano        text not null check (tamano in ('pequeno', 'mediano', 'grande')),
  recargo       numeric(10, 2) not null default 0 check (recargo >= 0 and recargo < 10000),
  minutos_extra integer not null default 0 check (minutos_extra between 0 and 600),
  unique (servicio_id, tamano),
  foreign key (servicio_id, negocio_id) references public.servicios (id, negocio_id)
);
alter table public.servicio_tamanos enable row level security;

create table public.extras (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id),
  nombre      text not null check (length(btrim(nombre)) between 1 and 60),
  precio      numeric(10, 2) not null check (precio >= 0 and precio < 10000),
  minutos     integer not null default 0 check (minutos between 0 and 600),
  activo      boolean not null default true,
  unique (id, negocio_id)
);
alter table public.extras enable row level security;

-- Horario semanal: 0 = domingo … 6 = sábado. `abre` y `cierra` nulos = cerrado.
create table public.horario_atencion (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id),
  dia_semana  smallint not null check (dia_semana between 0 and 6),
  abre        time,
  cierra      time,
  unique (negocio_id, dia_semana),
  check ((abre is null) = (cierra is null) and (abre is null or abre < cierra))
);
alter table public.horario_atencion enable row level security;

create table public.excepciones_horario (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id),
  fecha       date not null,
  motivo      text not null check (length(btrim(motivo)) between 1 and 120),
  abre        time,
  cierra      time,
  unique (negocio_id, fecha),
  check ((abre is null) = (cierra is null) and (abre is null or abre < cierra))
);
alter table public.excepciones_horario enable row level security;

-- ───────────────────────── Lectura para el equipo ─────────────────────────
create policy servicios_lectura on public.servicios for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));
create policy servicio_tamanos_lectura on public.servicio_tamanos for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));
create policy extras_lectura on public.extras for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));
create policy horario_lectura on public.horario_atencion for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));
create policy excepciones_lectura on public.excepciones_horario for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));

grant select on public.servicios, public.servicio_tamanos, public.extras,
                public.horario_atencion, public.excepciones_horario to authenticated;

-- ───────────────────────── Escritura: solo gerencia ─────────────────────────
-- p_tamanos: [{"tamano":"pequeno","recargo":0,"minutos_extra":0}, …]
create function public.guardar_servicio(
  p_id uuid, p_nombre text, p_tipo text, p_descripcion text, p_imagen text,
  p_precio_base numeric, p_duracion_min integer, p_visible_en_web boolean,
  p_activo boolean, p_orden integer, p_tamanos jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_negocio uuid := public.exigir_rol(array['gerencia']);
  v_id uuid;
  v_anterior numeric;
  t jsonb;
begin
  if p_id is null then
    insert into public.servicios (negocio_id, nombre, tipo, descripcion, imagen, precio_base,
                                  duracion_min, visible_en_web, activo, orden)
    values (v_negocio, btrim(p_nombre), p_tipo, nullif(btrim(p_descripcion), ''), nullif(p_imagen, ''),
            p_precio_base, p_duracion_min, p_visible_en_web, p_activo, coalesce(p_orden, 0))
    returning id into v_id;
  else
    select precio_base into v_anterior from public.servicios where id = p_id and negocio_id = v_negocio;
    if not found then
      raise exception 'Servicio no encontrado' using errcode = 'P0002';
    end if;
    update public.servicios set nombre = btrim(p_nombre), tipo = p_tipo,
      descripcion = nullif(btrim(p_descripcion), ''), imagen = nullif(p_imagen, ''),
      precio_base = p_precio_base, duracion_min = p_duracion_min,
      visible_en_web = p_visible_en_web, activo = p_activo, orden = coalesce(p_orden, 0)
    where id = p_id and negocio_id = v_negocio;
    v_id := p_id;
  end if;

  for t in select * from jsonb_array_elements(coalesce(p_tamanos, '[]'::jsonb)) loop
    insert into public.servicio_tamanos (negocio_id, servicio_id, tamano, recargo, minutos_extra)
    values (v_negocio, v_id, t ->> 'tamano', (t ->> 'recargo')::numeric, (t ->> 'minutos_extra')::integer)
    on conflict (servicio_id, tamano) do update
      set recargo = excluded.recargo, minutos_extra = excluded.minutos_extra;
  end loop;

  perform public.registrar_auditoria(
    case when p_id is null then 'servicio_creado' else 'servicio_editado' end, 'servicios', v_id,
    jsonb_build_object('campos', 'nombre, precio, duración, tamaños',
      'precio_base', p_precio_base, 'precio_anterior', v_anterior));
  return v_id;
end $$;

create function public.guardar_extra(
  p_id uuid, p_nombre text, p_precio numeric, p_minutos integer, p_activo boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_negocio uuid := public.exigir_rol(array['gerencia']);
  v_id uuid;
begin
  if p_id is null then
    insert into public.extras (negocio_id, nombre, precio, minutos, activo)
    values (v_negocio, btrim(p_nombre), p_precio, p_minutos, p_activo) returning id into v_id;
  else
    update public.extras set nombre = btrim(p_nombre), precio = p_precio, minutos = p_minutos, activo = p_activo
    where id = p_id and negocio_id = v_negocio returning id into v_id;
    if v_id is null then
      raise exception 'Extra no encontrado' using errcode = 'P0002';
    end if;
  end if;
  perform public.registrar_auditoria(
    case when p_id is null then 'extra_creado' else 'extra_editado' end, 'extras', v_id,
    jsonb_build_object('precio', p_precio));
  return v_id;
end $$;

create function public.guardar_horario(p_dia smallint, p_abre time, p_cierra time) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['gerencia']);
begin
  insert into public.horario_atencion (negocio_id, dia_semana, abre, cierra)
  values (v_negocio, p_dia, p_abre, p_cierra)
  on conflict (negocio_id, dia_semana) do update set abre = excluded.abre, cierra = excluded.cierra;
  perform public.registrar_auditoria('horario_editado', 'horario_atencion', null,
    jsonb_build_object('dia', p_dia, 'cerrado', p_abre is null));
end $$;

revoke all on function public.guardar_servicio(uuid, text, text, text, text, numeric, integer, boolean, boolean, integer, jsonb) from public, anon;
revoke all on function public.guardar_extra(uuid, text, numeric, integer, boolean) from public, anon;
revoke all on function public.guardar_horario(smallint, time, time) from public, anon;
grant execute on function public.guardar_servicio(uuid, text, text, text, text, numeric, integer, boolean, boolean, integer, jsonb) to authenticated;
grant execute on function public.guardar_extra(uuid, text, numeric, integer, boolean) to authenticated;
grant execute on function public.guardar_horario(smallint, time, time) to authenticated;

-- ───────────────────────── Vistas públicas web_* ─────────────────────────
-- Exponen solo columnas elegidas: sin costos internos, sin ids de negocio ni datos personales.
create view public.web_negocio with (security_invoker = false) as
  select slug, nombre, direccion, whatsapp, zona_horaria from public.negocios where activo;

create view public.web_servicios with (security_invoker = false) as
  select n.slug as negocio, s.id, s.nombre, s.tipo, s.descripcion, s.imagen, s.precio_base,
         s.duracion_min, s.orden,
         coalesce((select jsonb_agg(jsonb_build_object('tamano', t.tamano, 'recargo', t.recargo,
                                                        'minutos_extra', t.minutos_extra)
                                    order by t.recargo, t.minutos_extra)
                   from public.servicio_tamanos t where t.servicio_id = s.id), '[]'::jsonb) as tamanos
  from public.servicios s join public.negocios n on n.id = s.negocio_id
  where s.activo and s.visible_en_web and n.activo;

create view public.web_extras with (security_invoker = false) as
  select n.slug as negocio, e.id, e.nombre, e.precio, e.minutos
  from public.extras e join public.negocios n on n.id = e.negocio_id
  where e.activo and n.activo;

create view public.web_horario with (security_invoker = false) as
  select n.slug as negocio, h.dia_semana, h.abre, h.cierra
  from public.horario_atencion h join public.negocios n on n.id = h.negocio_id
  where n.activo;

grant select on public.web_negocio, public.web_servicios, public.web_extras, public.web_horario
  to anon, authenticated;
