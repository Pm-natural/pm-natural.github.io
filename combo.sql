-- P.M Natural: combo editable desde el panel. Ejecutar después de supabase.sql y pedidos.sql.

create table if not exists public.combo (
  id            int primary key default 1 check (id = 1),      -- hay un solo combo
  activo        boolean not null default true,
  etiqueta      text not null default '' check (char_length(etiqueta) <= 60),
  titulo        text not null check (char_length(trim(titulo)) between 1 and 60),
  boton         text not null check (char_length(trim(boton)) between 1 and 30),
  precio_oferta numeric(10,2) check (precio_oferta > 0),       -- vacío = sin oferta
  productos     jsonb not null default '[]' check (jsonb_typeof(productos) = 'array' and jsonb_array_length(productos) <= 12)
);                                                             -- productos: [{"id": 1, "cantidad": 1, "nota": "Lavado"}, …] en orden

alter table public.combo enable row level security;
drop policy if exists "todos ven el combo" on public.combo;
drop policy if exists "admin edita el combo" on public.combo;
create policy "todos ven el combo" on public.combo for select using (true);
create policy "admin edita el combo" on public.combo for update to authenticated using (public.es_admin()) with check (public.es_admin());
revoke all on public.combo from anon, authenticated;
grant select on public.combo to anon, authenticated;
grant update on public.combo to authenticated;

-- Empieza igual que el combo que ya estaba en la tienda
insert into public.combo (etiqueta, titulo, boton, precio_oferta, productos)
select 'Tu rutina en seis pasos', 'Llévate el combo completo', 'Agregar el combo', 1500,
  coalesce(jsonb_agg(jsonb_build_object('id', id, 'cantidad', 1, 'nota',
    (array['Antes del lavado','Lavado','Mascarilla, 15 a 20 min','Sin enjuague','En el cuero cabelludo','Toque final'])[paso_rutina]) order by paso_rutina), '[]')
from public.productos where activo and paso_rutina between 1 and 6
on conflict (id) do nothing;

-- El pedido aplica la oferta que esté guardada en el combo
create or replace function public.crear_pedido(p_nombre text, p_items jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_productos jsonb; v_total numeric; v_id bigint; v_hay int; v_veces int; v_normal numeric; v_combo public.combo;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Pedido no válido';
  end if;
  -- freno contra envíos masivos
  if (select count(*) from public.pedidos where creado > now() - interval '1 minute') >= 20 then
    raise exception 'Demasiados pedidos seguidos';
  end if;
  select jsonb_agg(jsonb_build_object('nombre', p.nombre, 'cantidad', i.n, 'precio', p.precio) order by p.id), sum(p.precio * i.n)
    into v_productos, v_total
    from (select (x->>'id')::bigint as id, sum((x->>'n')::int) as n from jsonb_array_elements(p_items) x group by 1) i
    join public.productos p on p.id = i.id and p.activo
   where i.n between 1 and 99;
  if v_productos is null then raise exception 'Pedido sin productos'; end if;
  -- oferta: cada combo completo cuesta el precio de oferta guardado en el panel
  select * into v_combo from public.combo where id = 1 and activo and precio_oferta is not null;
  if found then
    select count(*), min(coalesce(i.n, 0) / c.cantidad), sum(p.precio * c.cantidad)
      into v_hay, v_veces, v_normal
      from (select (x->>'id')::bigint as id, greatest((x->>'cantidad')::int, 1) as cantidad from jsonb_array_elements(v_combo.productos) x) c
      join public.productos p on p.id = c.id and p.activo and p.precio > 0
      left join (select (x->>'id')::bigint as id, sum((x->>'n')::int) as n from jsonb_array_elements(p_items) x group by 1) i
        on i.id = p.id and i.n between 1 and 99;
    if v_hay = jsonb_array_length(v_combo.productos) and v_veces > 0 and v_normal > v_combo.precio_oferta then
      v_total := v_total - v_veces * (v_normal - v_combo.precio_oferta);
      v_productos := v_productos || jsonb_build_array(jsonb_build_object(
        'nombre', 'Oferta del combo (RD$' || to_char(v_combo.precio_oferta, 'FM99,999,990.00') || ')',
        'cantidad', v_veces, 'precio', v_combo.precio_oferta - v_normal));
    end if;
  end if;
  insert into public.pedidos (nombre, productos, total) values (trim(p_nombre), v_productos, v_total) returning id into v_id;
  return v_id;
end $$;
