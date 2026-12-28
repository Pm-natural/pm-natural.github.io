-- P.M Natural: pega todo este archivo en Supabase > SQL Editor y pulsa Run (una sola vez).

create table public.productos (
  id          bigint generated always as identity primary key,
  nombre      text not null check (length(trim(nombre)) > 0),
  tipo        text not null check (tipo in ('Champú','Acondicionador','Tratamiento','Aceite')),
  precio      numeric(10,2) not null check (precio >= 0),
  descripcion text not null default '',
  foto_url    text,
  paso_rutina int unique check (paso_rutina between 1 and 4),
  activo      boolean not null default true
);

-- Solo las cuentas anotadas aquí pueden cambiar productos
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;

create function public.es_admin() returns boolean
language sql security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

alter table public.productos enable row level security;
create policy "ver productos activos" on public.productos for select using (activo or public.es_admin());
create policy "admin crea"    on public.productos for insert to authenticated with check (public.es_admin());
create policy "admin edita"   on public.productos for update to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "admin elimina" on public.productos for delete to authenticated using (public.es_admin());

grant select on public.productos to anon, authenticated;
grant insert, update, delete on public.productos to authenticated;
grant execute on function public.es_admin() to anon, authenticated;

-- Fotos de productos (lectura pública, solo el admin sube)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 3145728, array['image/jpeg','image/png','image/webp']);
create policy "admin sube fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.es_admin());

-- Productos de ejemplo (luego los editas o eliminas desde el panel)
insert into public.productos (nombre, tipo, precio, descripcion, paso_rutina) values
  ('Champú de Romero',         'Champú',         12, 'Limpieza suave para el uso diario.',   1),
  ('Acondicionador de Aloe',   'Acondicionador', 12, 'Ayuda a desenredar y suavizar.',       2),
  ('Mascarilla de Karité',     'Tratamiento',    18, 'Nutrición intensa para cabello seco.', 3),
  ('Aceite de Argán',          'Aceite',         15, 'Brillo y suavidad en las puntas.',     4),
  ('Aceite de Ricino',         'Aceite',         10, 'Para masajes en el cuero cabelludo.',  null),
  ('Crema para Peinar de Coco','Tratamiento',    14, 'Define y controla el frizz.',          null);

-- Ingredientes de cada producto (se muestran en "Ver detalle")
alter table public.productos add column if not exists ingredientes text not null default '' check (char_length(ingredientes) <= 1000);

-- Beneficios (uno por línea) y modo de uso, también para "Ver detalle"
alter table public.productos add column if not exists beneficios text not null default '' check (char_length(beneficios) <= 1000);
alter table public.productos add column if not exists modo_uso text not null default '' check (char_length(modo_uso) <= 1000);

-- El combo tiene seis pasos
alter table public.productos drop constraint if exists productos_paso_rutina_check;
alter table public.productos add constraint productos_paso_rutina_check check (paso_rutina between 1 and 6);
