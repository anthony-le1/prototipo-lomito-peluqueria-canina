-- service_role es el rol del servidor: se salta RLS y nunca llega al navegador.
-- Con auto_expose_new_tables en false no recibe permisos por defecto, así que se los damos
-- explícitamente (la auditoría sigue protegida por sus triggers).
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
