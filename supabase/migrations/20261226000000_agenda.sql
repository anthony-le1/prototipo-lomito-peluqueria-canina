-- Lomito · agenda, dueños, mascotas y reservas (fase S3)
-- La regla principal vive aquí: un profesional no atiende dos mascotas a la vez,
-- una mascota no está en dos turnos a la vez, y la duración depende del servicio,
-- el tamaño y los extras. Dos reservas del mismo turno: solo entra una.

create extension if not exists btree_gist with schema extensions;

-- Auditoría desde funciones que ya conocen el negocio (reservas web, sin usuario).
create function public.auditar(p_negocio uuid, p_usuario uuid, p_accion text, p_tabla text,
                               p_registro uuid, p_detalle jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.auditoria (negocio_id, usuario_id, accion, tabla, registro_id, detalle, ip)
  values (p_negocio, p_usuario, p_accion, p_tabla, p_registro, coalesce(p_detalle, '{}'::jsonb), public.ip_de_peticion())
$$;
revoke all on function public.auditar(uuid, uuid, text, text, uuid, jsonb) from public, anon, authenticated;

-- Límite de peticiones por clave (hash) y ventana. Solo servidor.
create function public.limitar_peticion(p_clave_hash text, p_max integer, p_ventana_seg integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_ventana timestamptz; v_cuenta integer;
begin
  v_ventana := to_timestamp(floor(extract(epoch from now()) / p_ventana_seg) * p_ventana_seg);
  insert into public.limites_peticiones (clave_hash, ventana, contador) values (p_clave_hash, v_ventana, 1)
  on conflict (clave_hash, ventana) do update set contador = public.limites_peticiones.contador + 1
  returning contador into v_cuenta;
  return v_cuenta <= p_max;
end $$;
revoke all on function public.limitar_peticion(text, integer, integer) from public, anon, authenticated;
grant execute on function public.limitar_peticion(text, integer, integer) to service_role;

-- ───────────────────────────── Tablas ─────────────────────────────
create table public.profesionales (
  id         uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id),
  perfil_id  uuid references public.perfiles (id),
  nombre     text not null check (length(btrim(nombre)) between 1 and 80),
  tipo       text not null check (tipo in ('peluquero', 'veterinario')),
  activo     boolean not null default true,
  unique (id, negocio_id)
);
alter table public.profesionales enable row level security;

create table public.duenos (
  id         uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id),
  nombre     text not null check (length(btrim(nombre)) between 1 and 120),
  celular    text not null check (celular ~ '^[0-9]{8,15}$'),
  correo     text check (correo is null or (length(correo) <= 254 and correo like '%_@_%')),
  creado_en  timestamptz not null default now(),
  unique (id, negocio_id),
  unique (negocio_id, celular)
);
alter table public.duenos enable row level security;

create table public.mascotas (
  id            uuid primary key default gen_random_uuid(),
  negocio_id    uuid not null references public.negocios (id),
  dueno_id      uuid not null,
  nombre        text not null check (length(btrim(nombre)) between 1 and 60),
  especie       text not null default 'perro' check (especie in ('perro', 'gato', 'otro')),
  raza          text check (length(raza) <= 60),
  tamano        text not null check (tamano in ('pequeno', 'mediano', 'grande')),
  nacimiento    date,
  alergias      text check (length(alergias) <= 300),
  notas_manejo  text check (length(notas_manejo) <= 500),
  activo        boolean not null default true,
  creado_en     timestamptz not null default now(),
  unique (id, negocio_id),
  foreign key (dueno_id, negocio_id) references public.duenos (id, negocio_id)
);
create unique index mascotas_dueno_nombre on public.mascotas (dueno_id, lower(nombre));
alter table public.mascotas enable row level security;

create table public.citas (
  id             uuid primary key default gen_random_uuid(),
  negocio_id     uuid not null references public.negocios (id),
  mascota_id     uuid not null,
  profesional_id uuid not null,
  servicio_id    uuid not null,
  tamano         text check (tamano in ('pequeno', 'mediano', 'grande')),
  periodo        tstzrange not null check (not isempty(periodo)),
  total          numeric(10, 2) not null check (total >= 0),
  estado         text not null default 'pendiente'
                   check (estado in ('pendiente', 'confirmada', 'cancelada', 'no_asistio', 'atendida')),
  origen         text not null check (origen in ('web', 'panel', 'whatsapp')),
  creado_en      timestamptz not null default now(),
  unique (id, negocio_id),
  foreign key (mascota_id, negocio_id) references public.mascotas (id, negocio_id),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id),
  foreign key (servicio_id, negocio_id) references public.servicios (id, negocio_id),
  constraint profesional_sin_cruce exclude using gist
    (profesional_id with =, periodo with &&) where (estado not in ('cancelada', 'no_asistio')),
  constraint mascota_sin_cruce exclude using gist
    (mascota_id with =, periodo with &&) where (estado not in ('cancelada', 'no_asistio'))
);
create index citas_negocio_periodo on public.citas using gist (negocio_id, periodo);
alter table public.citas enable row level security;

create table public.cita_extras (
  id         uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id),
  cita_id    uuid not null,
  extra_id   uuid not null,
  precio     numeric(10, 2) not null check (precio >= 0),
  foreign key (cita_id, negocio_id) references public.citas (id, negocio_id),
  foreign key (extra_id, negocio_id) references public.extras (id, negocio_id),
  unique (cita_id, extra_id)
);
alter table public.cita_extras enable row level security;

-- ───────────────────────────── Lectura (RLS) ─────────────────────────────
create policy profesionales_lectura on public.profesionales for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));

-- Datos del dueño: solo recepción y gerencia
create policy duenos_lectura on public.duenos for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) in ('recepcion', 'gerencia'));

create policy mascotas_lectura on public.mascotas for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));

-- Recepción y gerencia ven toda la agenda; peluqueros y veterinarios, sus turnos
create policy citas_lectura on public.citas for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and ((select public.mi_rol()) in ('recepcion', 'gerencia')
              or exists (select 1 from public.profesionales p
                         where p.id = citas.profesional_id and p.perfil_id = (select auth.uid()))));

create policy cita_extras_lectura on public.cita_extras for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) in ('recepcion', 'gerencia'));

grant select on public.profesionales, public.duenos, public.mascotas, public.citas, public.cita_extras to authenticated;

-- ───────────────────────── Cálculo de duración y precio ─────────────────────────
create function public.calcular_cita(p_negocio uuid, p_servicio uuid, p_tamano text, p_extras uuid[])
returns table (precio numeric, minutos integer, tipo text)
language plpgsql stable security definer set search_path = '' as $$
declare
  s record; t record; v_extras uuid[]; n_extras integer; e_precio numeric; e_min integer;
begin
  select * into s from public.servicios
   where id = p_servicio and negocio_id = p_negocio and activo;
  if not found then
    raise exception 'Servicio no disponible' using errcode = 'P0002';
  end if;
  if s.tipo <> 'consulta' then
    select * into t from public.servicio_tamanos where servicio_id = s.id and tamano = p_tamano;
    if not found then
      raise exception 'Tamaño no válido para este servicio' using errcode = '22023';
    end if;
  end if;
  select coalesce(array_agg(distinct x), '{}') into v_extras from unnest(coalesce(p_extras, '{}')) x;
  select count(*), coalesce(sum(e.precio), 0), coalesce(sum(e.minutos), 0)
    into n_extras, e_precio, e_min
    from public.extras e where e.negocio_id = p_negocio and e.activo and e.id = any (v_extras);
  if n_extras <> cardinality(v_extras) then
    raise exception 'Extra no disponible' using errcode = 'P0002';
  end if;
  return query select s.precio_base + coalesce(t.recargo, 0) + e_precio,
                      s.duracion_min + coalesce(t.minutos_extra, 0) + e_min, s.tipo;
end $$;
revoke all on function public.calcular_cita(uuid, uuid, text, uuid[]) from public, anon, authenticated;

-- ───────────────────────── Turnos disponibles ─────────────────────────
-- Cada 30 minutos dentro del horario (con sus excepciones), con la duración completa libre,
-- desde dentro de 1 hora y hasta 60 días. Devuelve cada inicio con un profesional libre.
create function public.slots_libres(p_negocio uuid, p_servicio uuid, p_tamano text, p_extras uuid[], p_fecha date)
returns table (inicio timestamptz, profesional_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tz text; v_min integer; v_tipo text; v_abre time; v_cierra time; v_hoy date;
begin
  select zona_horaria into v_tz from public.negocios where id = p_negocio;
  v_hoy := (now() at time zone v_tz)::date;
  if p_fecha < v_hoy or p_fecha > v_hoy + 60 then return; end if;

  select c.minutos, c.tipo into v_min, v_tipo from public.calcular_cita(p_negocio, p_servicio, p_tamano, p_extras) c;

  select e.abre, e.cierra into v_abre, v_cierra
    from public.excepciones_horario e where e.negocio_id = p_negocio and e.fecha = p_fecha;
  if not found then
    select h.abre, h.cierra into v_abre, v_cierra from public.horario_atencion h
     where h.negocio_id = p_negocio and h.dia_semana = extract(dow from p_fecha);
  end if;
  if v_abre is null or v_cierra is null then return; end if;

  return query
    select g.ini, p.id
    from generate_series((p_fecha + v_abre) at time zone v_tz,
                         (p_fecha + v_cierra) at time zone v_tz - make_interval(mins => v_min),
                         interval '30 minutes') as g(ini)
    cross join public.profesionales p
    where p.negocio_id = p_negocio and p.activo
      and p.tipo = case when v_tipo = 'consulta' then 'veterinario' else 'peluquero' end
      and g.ini > now() + interval '1 hour'
      and not exists (
        select 1 from public.citas c
        where c.profesional_id = p.id and c.estado not in ('cancelada', 'no_asistio')
          and c.periodo && tstzrange(g.ini, g.ini + make_interval(mins => v_min)))
    order by g.ini, p.id;
end $$;
revoke all on function public.slots_libres(uuid, uuid, text, uuid[], date) from public, anon, authenticated;

-- Web: el negocio se resuelve por su slug (configurado en el servidor), solo con service_role.
create function public.turnos_disponibles_web(p_slug text, p_servicio uuid, p_tamano text, p_extras uuid[], p_fecha date)
returns table (inicio timestamptz)
language sql stable security definer set search_path = '' as $$
  select distinct s.inicio
  from public.slots_libres((select id from public.negocios where slug = p_slug and activo),
                           p_servicio, p_tamano, p_extras, p_fecha) s
  order by 1
$$;
revoke all on function public.turnos_disponibles_web(text, uuid, text, uuid[], date) from public, anon, authenticated;
grant execute on function public.turnos_disponibles_web(text, uuid, text, uuid[], date) to service_role;

-- Panel: el negocio sale de la sesión.
create function public.turnos_disponibles(p_servicio uuid, p_tamano text, p_extras uuid[], p_fecha date)
returns table (inicio timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
begin
  return query select distinct s.inicio from public.slots_libres(v_negocio, p_servicio, p_tamano, p_extras, p_fecha) s order by 1;
end $$;
revoke all on function public.turnos_disponibles(uuid, text, uuid[], date) from public, anon;
grant execute on function public.turnos_disponibles(uuid, text, uuid[], date) to authenticated;

-- ───────────────────────── Reservar ─────────────────────────
create function public.reservar_core(
  p_negocio uuid, p_usuario uuid, p_origen text, p_servicio uuid, p_tamano text, p_extras uuid[],
  p_inicio timestamptz, p_nombre text, p_celular text, p_correo text, p_mascota text, p_raza text,
  p_acepta_avisos boolean, p_version_politica text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_precio numeric; v_min integer; v_tipo text;
  v_celular text := regexp_replace(coalesce(p_celular, ''), '\D', '', 'g');
  v_dueno uuid; v_mascota uuid; v_cita uuid; v_prof uuid; v_canal text; v_tam text;
  x uuid;
begin
  if length(btrim(coalesce(p_nombre, ''))) not between 1 and 120 then
    raise exception 'Escribe tu nombre' using errcode = '22023'; end if;
  if v_celular !~ '^[0-9]{8,15}$' then
    raise exception 'El celular no es válido' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_mascota, ''))) not between 1 and 60 then
    raise exception 'Escribe el nombre de la mascota' using errcode = '22023'; end if;
  if nullif(btrim(p_correo), '') is not null and (length(p_correo) > 254 or p_correo not like '%_@_%') then
    raise exception 'El correo no es válido' using errcode = '22023'; end if;

  select c.precio, c.minutos, c.tipo into v_precio, v_min, v_tipo
    from public.calcular_cita(p_negocio, p_servicio, p_tamano, p_extras) c;
  v_tam := coalesce(p_tamano, 'mediano');

  if not exists (select 1 from public.slots_libres(p_negocio, p_servicio, p_tamano, p_extras,
                   (p_inicio at time zone (select zona_horaria from public.negocios where id = p_negocio))::date) s
                 where s.inicio = p_inicio) then
    raise exception 'Ese turno ya no está disponible' using errcode = 'LT001';
  end if;

  -- Dueño y mascota: se reutilizan por celular y nombre; nunca se pisan los datos existentes
  insert into public.duenos (negocio_id, nombre, celular, correo)
  values (p_negocio, btrim(p_nombre), v_celular, nullif(btrim(p_correo), ''))
  on conflict (negocio_id, celular) do nothing;
  select id into v_dueno from public.duenos where negocio_id = p_negocio and celular = v_celular;

  insert into public.mascotas (negocio_id, dueno_id, nombre, raza, tamano)
  values (p_negocio, v_dueno, btrim(p_mascota), nullif(btrim(p_raza), ''), v_tam)
  on conflict (dueno_id, lower(nombre)) do nothing;
  select id into v_mascota from public.mascotas where dueno_id = v_dueno and lower(nombre) = lower(btrim(p_mascota));

  -- Un profesional libre; si otra reserva gana la carrera, la restricción avisa y se prueba el siguiente
  for v_prof in select s.profesional_id from public.slots_libres(p_negocio, p_servicio, p_tamano, p_extras,
                   (p_inicio at time zone (select zona_horaria from public.negocios where id = p_negocio))::date) s
                 where s.inicio = p_inicio order by s.profesional_id loop
    begin
      insert into public.citas (negocio_id, mascota_id, profesional_id, servicio_id, tamano, periodo, total, estado, origen)
      values (p_negocio, v_mascota, v_prof, p_servicio, p_tamano,
              tstzrange(p_inicio, p_inicio + make_interval(mins => v_min)), v_precio,
              case when p_origen = 'panel' then 'confirmada' else 'pendiente' end, p_origen)
      returning id into v_cita;
      exit;
    exception when exclusion_violation then
      v_cita := null;
    end;
  end loop;
  if v_cita is null then
    raise exception 'Ese turno acaba de ocuparse' using errcode = 'LT001';
  end if;

  foreach x in array coalesce((select array_agg(distinct e) from unnest(coalesce(p_extras, '{}')) e), '{}') loop
    insert into public.cita_extras (negocio_id, cita_id, extra_id, precio)
    select p_negocio, v_cita, x, e.precio from public.extras e where e.id = x and e.negocio_id = p_negocio;
  end loop;

  v_canal := case p_origen when 'panel' then 'mostrador' when 'whatsapp' then 'whatsapp' else 'web' end;
  insert into public.consentimientos (negocio_id, titular_id, finalidad, version_politica, canal)
  values (p_negocio, v_dueno, 'reserva', coalesce(p_version_politica, 'v0'), v_canal);
  if p_acepta_avisos then
    insert into public.consentimientos (negocio_id, titular_id, finalidad, version_politica, canal)
    values (p_negocio, v_dueno, 'avisos', coalesce(p_version_politica, 'v0'), v_canal);
  end if;

  perform public.auditar(p_negocio, p_usuario, 'cita_reservada', 'citas', v_cita, jsonb_build_object('origen', p_origen));
  return v_cita;
end $$;
revoke all on function public.reservar_core(uuid, uuid, text, uuid, text, uuid[], timestamptz, text, text, text, text, text, boolean, text)
  from public, anon, authenticated;

create function public.reservar_turno_web(
  p_slug text, p_servicio uuid, p_tamano text, p_extras uuid[], p_inicio timestamptz, p_nombre text,
  p_celular text, p_correo text, p_mascota text, p_raza text, p_acepta_avisos boolean, p_version_politica text
) returns uuid
language sql security definer set search_path = '' as $$
  select public.reservar_core((select id from public.negocios where slug = p_slug and activo), null, 'web',
    p_servicio, p_tamano, p_extras, p_inicio, p_nombre, p_celular, p_correo, p_mascota, p_raza,
    p_acepta_avisos, p_version_politica)
$$;
revoke all on function public.reservar_turno_web(text, uuid, text, uuid[], timestamptz, text, text, text, text, text, boolean, text)
  from public, anon, authenticated;
grant execute on function public.reservar_turno_web(text, uuid, text, uuid[], timestamptz, text, text, text, text, text, boolean, text)
  to service_role;

create function public.reservar_turno(
  p_servicio uuid, p_tamano text, p_extras uuid[], p_inicio timestamptz, p_nombre text,
  p_celular text, p_correo text, p_mascota text, p_raza text, p_acepta_avisos boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
begin
  return public.reservar_core(v_negocio, (select auth.uid()), 'panel', p_servicio, p_tamano, p_extras,
    p_inicio, p_nombre, p_celular, p_correo, p_mascota, p_raza, p_acepta_avisos, 'mostrador-v0');
end $$;
revoke all on function public.reservar_turno(uuid, text, uuid[], timestamptz, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.reservar_turno(uuid, text, uuid[], timestamptz, text, text, text, text, text, boolean) to authenticated;

-- ───────────────────────── Estados de la cita y notas de la mascota ─────────────────────────
-- «atendida» la pone el tablero del día (S4), no esta función.
create function public.cambiar_estado_cita(p_cita uuid, p_estado text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']); v_actual text;
begin
  select estado into v_actual from public.citas where id = p_cita and negocio_id = v_negocio for update;
  if not found then raise exception 'Cita no encontrada' using errcode = 'P0002'; end if;
  if not ((v_actual = 'pendiente' and p_estado in ('confirmada', 'cancelada'))
       or (v_actual = 'confirmada' and p_estado in ('cancelada', 'no_asistio'))) then
    raise exception 'No se puede pasar de % a %', v_actual, p_estado using errcode = '22023';
  end if;
  update public.citas set estado = p_estado where id = p_cita;
  perform public.registrar_auditoria('cita_' || p_estado, 'citas', p_cita);
end $$;
revoke all on function public.cambiar_estado_cita(uuid, text) from public, anon;
grant execute on function public.cambiar_estado_cita(uuid, text) to authenticated;

create function public.guardar_notas_mascota(p_mascota uuid, p_alergias text, p_notas_manejo text, p_tamano text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'veterinario', 'gerencia']);
begin
  update public.mascotas set alergias = nullif(btrim(p_alergias), ''), notas_manejo = nullif(btrim(p_notas_manejo), ''),
         tamano = p_tamano
   where id = p_mascota and negocio_id = v_negocio;
  if not found then raise exception 'Mascota no encontrada' using errcode = 'P0002'; end if;
  perform public.registrar_auditoria('mascota_editada', 'mascotas', p_mascota,
    jsonb_build_object('campos', 'alergias, notas de manejo, tamaño'));
end $$;
revoke all on function public.guardar_notas_mascota(uuid, text, text, text) from public, anon;
grant execute on function public.guardar_notas_mascota(uuid, text, text, text) to authenticated;
