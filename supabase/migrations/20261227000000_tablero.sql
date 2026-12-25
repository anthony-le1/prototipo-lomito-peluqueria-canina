-- Lomito · tablero del día (fase S4)
-- Una visita sigue una sola dirección: espera → en proceso → lista → entregada.
-- Cada paso deja un evento que no se edita y, al quedar lista, un aviso que sale una sola vez.

create table public.visitas (
  id             uuid primary key default gen_random_uuid(),
  negocio_id     uuid not null references public.negocios (id),
  cita_id        uuid not null,
  mascota_id     uuid not null,
  profesional_id uuid not null,
  estado         text not null default 'espera' check (estado in ('espera', 'en_proceso', 'lista', 'entregada')),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (id, negocio_id),
  unique (cita_id),
  foreign key (cita_id, negocio_id) references public.citas (id, negocio_id),
  foreign key (mascota_id, negocio_id) references public.mascotas (id, negocio_id),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id)
);
create index visitas_tablero on public.visitas (negocio_id, estado, creado_en);
alter table public.visitas enable row level security;

create table public.visita_eventos (
  id         uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id),
  visita_id  uuid not null,
  estado     text not null check (estado in ('espera', 'en_proceso', 'lista', 'entregada')),
  usuario_id uuid references auth.users (id),
  creado_en  timestamptz not null default now(),
  foreign key (visita_id, negocio_id) references public.visitas (id, negocio_id)
);
create index visita_eventos_visita on public.visita_eventos (negocio_id, visita_id, creado_en);
alter table public.visita_eventos enable row level security;

-- Solo se agregan eventos: nunca se editan ni se borran
create function public.bloquear_cambios() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Esta tabla solo admite altas' using errcode = '42501';
end $$;
create trigger visita_eventos_sin_cambios before update or delete on public.visita_eventos
  for each row execute function public.bloquear_cambios();
create trigger visita_eventos_sin_vaciar before truncate on public.visita_eventos
  for each statement execute function public.bloquear_cambios();

-- Cola de avisos. No hay proveedor de mensajes aún: recepción envía por WhatsApp desde el panel
-- y marca el aviso como enviado. La clave única impide crear el mismo aviso dos veces.
create table public.avisos (
  id           uuid primary key default gen_random_uuid(),
  negocio_id   uuid not null references public.negocios (id),
  visita_id    uuid not null,
  tipo         text not null check (tipo in ('lista')),
  clave_unica  text not null unique,
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'enviado')),
  creado_en    timestamptz not null default now(),
  enviado_en   timestamptz,
  foreign key (visita_id, negocio_id) references public.visitas (id, negocio_id)
);
create index avisos_pendientes on public.avisos (negocio_id, estado);
alter table public.avisos enable row level security;

-- ───────────────────────────── Lectura ─────────────────────────────
-- Quien atiende ve el tablero completo del negocio (no hay datos de contacto aquí)
create policy visitas_lectura on public.visitas for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'peluquero', 'veterinario', 'gerencia'));
create policy visita_eventos_lectura on public.visita_eventos for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'gerencia'));
create policy avisos_lectura on public.avisos for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) in ('recepcion', 'gerencia'));
grant select on public.visitas, public.visita_eventos, public.avisos to authenticated;

-- ───────────────────────────── Escritura ─────────────────────────────
create function public.iniciar_visita(p_cita uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
  c record; v_visita uuid;
begin
  select * into c from public.citas where id = p_cita and negocio_id = v_negocio for update;
  if not found then raise exception 'Cita no encontrada' using errcode = 'P0002'; end if;
  if c.estado not in ('pendiente', 'confirmada') then
    raise exception 'La cita no se puede recibir (%)', c.estado using errcode = '22023'; end if;
  insert into public.visitas (negocio_id, cita_id, mascota_id, profesional_id)
  values (v_negocio, c.id, c.mascota_id, c.profesional_id)
  on conflict (cita_id) do nothing returning id into v_visita;
  if v_visita is null then raise exception 'La mascota ya fue recibida' using errcode = '22023'; end if;
  insert into public.visita_eventos (negocio_id, visita_id, estado, usuario_id)
  values (v_negocio, v_visita, 'espera', (select auth.uid()));
  perform public.registrar_auditoria('visita_iniciada', 'visitas', v_visita);
  return v_visita;
end $$;
revoke all on function public.iniciar_visita(uuid) from public, anon;
grant execute on function public.iniciar_visita(uuid) to authenticated;

create function public.avanzar_visita(p_visita uuid, p_estado text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_negocio uuid := public.exigir_rol(array['recepcion', 'peluquero', 'veterinario', 'gerencia']);
  v record; v_dueno uuid; v_siguiente text;
begin
  select * into v from public.visitas where id = p_visita and negocio_id = v_negocio for update;
  if not found then raise exception 'Visita no encontrada' using errcode = 'P0002'; end if;

  -- Peluqueros y veterinarios mueven solo lo suyo, y no entregan
  if public.mi_rol() in ('peluquero', 'veterinario') then
    if not exists (select 1 from public.profesionales p
                   where p.id = v.profesional_id and p.perfil_id = (select auth.uid())) then
      raise exception 'Esa visita es de otra persona' using errcode = '42501'; end if;
    if p_estado = 'entregada' then
      raise exception 'La entrega la registra recepción' using errcode = '42501'; end if;
  end if;

  v_siguiente := case v.estado when 'espera' then 'en_proceso' when 'en_proceso' then 'lista' when 'lista' then 'entregada' end;
  if v_siguiente is distinct from p_estado then
    raise exception 'No se puede pasar de % a %', v.estado, p_estado using errcode = '22023'; end if;

  update public.visitas set estado = p_estado, actualizado_en = now() where id = v.id;
  insert into public.visita_eventos (negocio_id, visita_id, estado, usuario_id)
  values (v_negocio, v.id, p_estado, (select auth.uid()));

  if p_estado = 'lista' then
    -- Aviso solo si el dueño aceptó avisos y no los retiró; una sola vez por visita
    select m.dueno_id into v_dueno from public.mascotas m where m.id = v.mascota_id;
    if exists (select 1 from public.consentimientos k
               where k.negocio_id = v_negocio and k.titular_id = v_dueno
                 and k.finalidad = 'avisos' and k.retirado_en is null) then
      insert into public.avisos (negocio_id, visita_id, tipo, clave_unica)
      values (v_negocio, v.id, 'lista', 'lista:' || v.id) on conflict (clave_unica) do nothing;
    end if;
  elsif p_estado = 'entregada' then
    update public.citas set estado = 'atendida' where id = v.cita_id;
  end if;
  perform public.registrar_auditoria('visita_' || p_estado, 'visitas', v.id);
end $$;
revoke all on function public.avanzar_visita(uuid, text) from public, anon;
grant execute on function public.avanzar_visita(uuid, text) to authenticated;

create function public.marcar_aviso_enviado(p_aviso uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
begin
  update public.avisos set estado = 'enviado', enviado_en = now()
   where id = p_aviso and negocio_id = v_negocio and estado = 'pendiente';
  if not found then raise exception 'Aviso no encontrado' using errcode = 'P0002'; end if;
  perform public.registrar_auditoria('aviso_enviado', 'avisos', p_aviso);
end $$;
revoke all on function public.marcar_aviso_enviado(uuid) from public, anon;
grant execute on function public.marcar_aviso_enviado(uuid) to authenticated;

-- Para el tablero: el celular del dueño con aviso pendiente, solo recepción y gerencia
create function public.avisos_pendientes() returns table (aviso_id uuid, mascota text, dueno text, celular text)
language plpgsql stable security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
begin
  return query
    select a.id, m.nombre, d.nombre, d.celular
    from public.avisos a
    join public.visitas v on v.id = a.visita_id and v.negocio_id = a.negocio_id
    join public.mascotas m on m.id = v.mascota_id
    join public.duenos d on d.id = m.dueno_id
    where a.negocio_id = v_negocio and a.estado = 'pendiente'
    order by a.creado_en;
end $$;
revoke all on function public.avisos_pendientes() from public, anon;
grant execute on function public.avisos_pendientes() to authenticated;
