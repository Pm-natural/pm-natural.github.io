-- P.M Natural: historial de pedidos. Ejecutar una sola vez, después de supabase.sql.

create table public.pedidos (
  id        bigint generated always as identity primary key,
  creado    timestamptz not null default now(),
  nombre    text not null check (length(trim(nombre)) between 1 and 60),
  productos jsonb not null,
  total     numeric(10,2) not null,
  estado    text not null default 'pendiente' check (estado in ('pendiente','vendido','no vendido'))
);

-- Solo el administrador ve, marca y borra pedidos
alter table public.pedidos enable row level security;
create policy "admin ve pedidos"    on public.pedidos for select to authenticated using (public.es_admin());
create policy "admin marca pedidos" on public.pedidos for update to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "admin borra pedidos" on public.pedidos for delete to authenticated using (public.es_admin());
revoke all on public.pedidos from anon, authenticated;
grant select, delete on public.pedidos to authenticated;
grant update (estado) on public.pedidos to authenticated;

-- La tienda registra pedidos solo por aquí: los nombres y precios salen de la base de datos
create function public.crear_pedido(p_nombre text, p_items jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_productos jsonb; v_total numeric; v_id bigint;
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
  insert into public.pedidos (nombre, productos, total) values (trim(p_nombre), v_productos, v_total) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.crear_pedido(text, jsonb) from public;
grant execute on function public.crear_pedido(text, jsonb) to anon, authenticated;

-- Oferta del combo completo: RD$1,500
create or replace function public.crear_pedido(p_nombre text, p_items jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_productos jsonb; v_total numeric; v_id bigint; v_hay int; v_veces int; v_normal numeric;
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
  -- oferta: cada combo completo (pasos 1 a 6) cuesta 1500
  select count(*), min(coalesce(i.n, 0)), sum(p.precio)
    into v_hay, v_veces, v_normal
    from public.productos p
    left join (select (x->>'id')::bigint as id, sum((x->>'n')::int) as n from jsonb_array_elements(p_items) x group by 1) i
      on i.id = p.id and i.n between 1 and 99
   where p.activo and p.paso_rutina between 1 and 6 and p.precio > 0;
  if v_hay = 6 and v_veces > 0 and v_normal > 1500 then
    v_total := v_total - v_veces * (v_normal - 1500);
    v_productos := v_productos || jsonb_build_array(jsonb_build_object('nombre', 'Oferta del combo (RD$1,500)', 'cantidad', v_veces, 'precio', 1500 - v_normal));
  end if;
  insert into public.pedidos (nombre, productos, total) values (trim(p_nombre), v_productos, v_total) returning id into v_id;
  return v_id;
end $$;
