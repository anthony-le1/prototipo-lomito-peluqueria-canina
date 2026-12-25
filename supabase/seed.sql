-- Datos ficticios para desarrollo local. No cargar datos reales de personas aquí.
insert into public.negocios (id, nombre, slug, direccion, zona_horaria)
values ('11111111-1111-1111-1111-111111111111', 'Lomito (demostración)', 'lomito-demo',
        'Quito, Ecuador', 'America/Guayaquil')
on conflict do nothing;
