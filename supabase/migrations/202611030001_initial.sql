begin;
create extension if not exists btree_gist;

create table public.profiles (
  id uuid primary key references auth.users(id),
  full_name text not null check (char_length(full_name) between 1 and 120),
  role text not null default 'user' check (role in ('user','admin'))
);
create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(code) between 1 and 40),
  name text not null check (char_length(name) between 1 and 120),
  category text not null check (char_length(category) between 1 and 60),
  location text not null check (char_length(location) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  status text not null default 'available' check (status in ('available','maintenance'))
);
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id),
  user_id uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  purpose text not null check (char_length(purpose) between 1 and 500),
  status text not null default 'reserved' check (status in ('reserved','cancelled','checked_out','completed')),
  created_at timestamptz not null default now(),
  check (isfinite(starts_at) and isfinite(ends_at) and ends_at > starts_at),
  exclude using gist (equipment_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
    where (status in ('reserved','checked_out'))
);
create table public.loans (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique references public.reservations(id),
  equipment_id uuid not null references public.equipment(id),
  user_id uuid not null references public.profiles(id),
  delivered_by uuid not null references public.profiles(id),
  responsible text not null check (char_length(responsible) between 1 and 120),
  delivered_at timestamptz not null default now(),
  due_at timestamptz not null,
  returned_at timestamptz,
  returned_by uuid references public.profiles(id),
  condition text check (condition in ('good','damaged')),
  observations text check (char_length(observations) <= 1000),
  check ((returned_at is null and returned_by is null and condition is null) or
         (returned_at is not null and returned_by is not null and condition is not null))
);
create unique index one_active_loan on public.loans(equipment_id) where returned_at is null;
create table public.history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  actor_id uuid not null references public.profiles(id),
  equipment_id uuid references public.equipment(id),
  reservation_id uuid references public.reservations(id),
  action text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);
create index reservations_user on public.reservations(user_id, starts_at);
create index loans_user on public.loans(user_id);
create index history_user on public.history(user_id, created_at);

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
create function public.require_admin() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Se requiere un administrador.' using errcode = '42501'; end if;
end; $$;
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name) values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''), split_part(new.email,'@',1), 'Usuario'),120));
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- Cubre cuentas existentes al instalar la migración. Los metadatos nunca asignan roles.
insert into public.profiles(id, full_name)
  select id, left(coalesce(nullif(trim(raw_user_meta_data->>'full_name'),''), split_part(email,'@',1), 'Usuario'),120) from auth.users on conflict do nothing;

alter table public.profiles enable row level security;
alter table public.equipment enable row level security;
alter table public.reservations enable row level security;
alter table public.loans enable row level security;
alter table public.history enable row level security;
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy equipment_read on public.equipment for select to authenticated using (true);
create policy reservations_read on public.reservations for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy loans_read on public.loans for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy history_read on public.history for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.profiles, public.equipment, public.reservations, public.loans, public.history from anon, authenticated;
grant select on public.profiles, public.equipment, public.reservations, public.loans, public.history to authenticated;

create function public.availability(p_start timestamptz, p_end timestamptz, p_exclude uuid default null)
returns table(equipment_id uuid, available boolean) language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Inicie sesión.' using errcode = '42501'; end if;
  if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_start < now() or p_end <= p_start then raise exception 'Periodo inválido o en el pasado.'; end if;
  return query select e.id, e.status = 'available'
    and not exists(select 1 from public.reservations r where r.equipment_id = e.id and r.status in ('reserved','checked_out') and (p_exclude is null or r.id <> p_exclude) and tstzrange(r.starts_at,r.ends_at,'[)') && tstzrange(p_start,p_end,'[)'))
    and not exists(select 1 from public.loans l where l.equipment_id = e.id and l.returned_at is null)
    from public.equipment e;
end; $$;

create function public.save_equipment(p_id uuid, p_code text, p_name text, p_category text, p_location text, p_description text, p_status text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if p_id is null then
    insert into public.equipment(code,name,category,location,description,status) values(trim(p_code),trim(p_name),trim(p_category),trim(p_location),trim(p_description),p_status) returning id into v_id;
  else
    perform 1 from public.equipment where id = p_id for update;
    if not found then raise exception 'Equipo no encontrado.'; end if;
    if p_status = 'maintenance' and exists(select 1 from public.loans where equipment_id = p_id and returned_at is null) then raise exception 'Registre primero la devolución del equipo.'; end if;
    update public.equipment set code=trim(p_code), name=trim(p_name), category=trim(p_category), location=trim(p_location), description=trim(p_description), status=p_status where id=p_id returning id into v_id;
  end if;
  insert into public.history(user_id,actor_id,equipment_id,action,details) values(auth.uid(),auth.uid(),v_id,'Equipo actualizado',p_status);
  return v_id;
end; $$;

create function public.save_reservation(p_id uuid, p_equipment uuid, p_start timestamptz, p_end timestamptz, p_purpose text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_equipment public.equipment; v_res public.reservations; v_id uuid; v_user uuid;
begin
  if auth.uid() is null then raise exception 'Inicie sesión.' using errcode = '42501'; end if;
  if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_start < now() or p_end <= p_start then raise exception 'Periodo inválido o en el pasado.'; end if;
  -- Todos los cambios sobre un equipo toman el mismo bloqueo, incluso mantenimiento y entregas.
  select * into v_equipment from public.equipment where id = p_equipment for update;
  if not found then raise exception 'Equipo no encontrado.'; end if;
  if v_equipment.status = 'maintenance' then raise exception 'El equipo está en mantenimiento.'; end if;
  if exists(select 1 from public.loans where equipment_id = p_equipment and returned_at is null) then raise exception 'El equipo tiene un préstamo activo.'; end if;
  v_user := auth.uid();
  if p_id is not null then
    select * into v_res from public.reservations where id = p_id for update;
    if not found then raise exception 'Reserva no encontrada.'; end if;
    if v_res.user_id <> auth.uid() and not public.is_admin() then raise exception 'No tiene permiso.' using errcode = '42501'; end if;
    if v_res.status <> 'reserved' or v_res.starts_at <= now() then raise exception 'Solo puede modificar reservas pendientes y futuras.'; end if;
    if v_res.equipment_id <> p_equipment then raise exception 'Cancele y cree otra reserva para cambiar de equipo.'; end if;
    v_user := v_res.user_id;
    update public.reservations set starts_at=p_start, ends_at=p_end, purpose=trim(p_purpose) where id=p_id returning id into v_id;
  else
    insert into public.reservations(equipment_id,user_id,starts_at,ends_at,purpose) values(p_equipment,v_user,p_start,p_end,trim(p_purpose)) returning id into v_id;
  end if;
  insert into public.history(user_id,actor_id,equipment_id,reservation_id,action) values(v_user,auth.uid(),p_equipment,v_id,case when p_id is null then 'Reserva creada' else 'Reserva modificada' end);
  return v_id;
exception when exclusion_violation then raise exception 'El equipo ya está reservado en ese horario.' using errcode = '23P01';
end; $$;

create function public.cancel_reservation(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_res public.reservations;
begin
  -- Mantener orden de bloqueos: equipo, reserva, préstamo.
  perform 1 from public.equipment where id = (select equipment_id from public.reservations where id=p_id) for update;
  select * into v_res from public.reservations where id=p_id for update;
  if not found then raise exception 'Reserva no encontrada.'; end if;
  if auth.uid() is null or (v_res.user_id <> auth.uid() and not public.is_admin()) then raise exception 'No tiene permiso.' using errcode='42501'; end if;
  if v_res.status <> 'reserved' then raise exception 'La reserva ya no se puede cancelar.'; end if;
  if v_res.starts_at <= now() and not public.is_admin() then raise exception 'La reserva ya comenzó; contacte a un administrador.'; end if;
  update public.reservations set status='cancelled' where id=p_id;
  insert into public.history(user_id,actor_id,equipment_id,reservation_id,action) values(v_res.user_id,auth.uid(),v_res.equipment_id,p_id,'Reserva cancelada');
end; $$;

create function public.deliver_loan(p_reservation uuid, p_responsible text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_res public.reservations; v_equipment public.equipment; v_id uuid;
begin
  perform public.require_admin();
  select * into v_equipment from public.equipment where id=(select equipment_id from public.reservations where id=p_reservation) for update;
  if not found then raise exception 'Reserva no encontrada.'; end if;
  select * into v_res from public.reservations where id=p_reservation for update;
  if v_equipment.status = 'maintenance' then raise exception 'El equipo está en mantenimiento.'; end if;
  if v_res.status <> 'reserved' or now() < v_res.starts_at or now() >= v_res.ends_at then raise exception 'La entrega debe realizarse dentro del horario reservado.'; end if;
  if exists(select 1 from public.loans where equipment_id=v_equipment.id and returned_at is null) then raise exception 'El equipo ya tiene un préstamo activo.'; end if;
  insert into public.loans(reservation_id,equipment_id,user_id,delivered_by,responsible,due_at) values(p_reservation,v_res.equipment_id,v_res.user_id,auth.uid(),trim(p_responsible),v_res.ends_at) returning id into v_id;
  update public.reservations set status='checked_out' where id=p_reservation;
  insert into public.history(user_id,actor_id,equipment_id,reservation_id,action,details) values(v_res.user_id,auth.uid(),v_res.equipment_id,p_reservation,'Equipo entregado',trim(p_responsible));
  return v_id;
end; $$;

create function public.return_loan(p_loan uuid, p_condition text, p_observations text) returns void language plpgsql security definer set search_path = '' as $$
declare v_loan public.loans;
begin
  perform public.require_admin();
  perform 1 from public.equipment where id=(select equipment_id from public.loans where id=p_loan) for update;
  select * into v_loan from public.loans where id=p_loan for update;
  if not found then raise exception 'Préstamo no encontrado.'; end if;
  if v_loan.returned_at is not null then raise exception 'La devolución ya fue registrada.'; end if;
  if p_condition is null or p_condition not in ('good','damaged') then raise exception 'Indique la condición del equipo.'; end if;
  update public.loans set returned_at=now(),returned_by=auth.uid(),condition=p_condition,observations=trim(p_observations) where id=p_loan;
  update public.reservations set status='completed' where id=v_loan.reservation_id;
  if p_condition='damaged' then update public.equipment set status='maintenance' where id=v_loan.equipment_id; end if;
  insert into public.history(user_id,actor_id,equipment_id,reservation_id,action,details) values(v_loan.user_id,auth.uid(),v_loan.equipment_id,v_loan.reservation_id,'Equipo devuelto',p_condition || ': ' || coalesce(trim(p_observations),''));
end; $$;

create function public.set_user_role(p_user uuid, p_role text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(75261103);
  perform public.require_admin();
  if p_user=auth.uid() then raise exception 'No puede modificar su propio rol.' using errcode='42501'; end if;
  if p_role is null or p_role not in ('user','admin') then raise exception 'Rol inválido.'; end if;
  update public.profiles set role=p_role where id=p_user;
  if not found then raise exception 'Usuario no encontrado.'; end if;
  insert into public.history(user_id,actor_id,action,details) values(p_user,auth.uid(),'Rol actualizado',p_role);
end; $$;

-- Ninguna función SECURITY DEFINER queda ejecutable por PUBLIC ni por anon.
revoke all on function public.is_admin(), public.require_admin(), public.handle_new_user(), public.availability(timestamptz,timestamptz,uuid), public.save_equipment(uuid,text,text,text,text,text,text), public.save_reservation(uuid,uuid,timestamptz,timestamptz,text), public.cancel_reservation(uuid), public.deliver_loan(uuid,text), public.return_loan(uuid,text,text), public.set_user_role(uuid,text) from public, anon;
grant execute on function public.is_admin(), public.availability(timestamptz,timestamptz,uuid), public.save_equipment(uuid,text,text,text,text,text,text), public.save_reservation(uuid,uuid,timestamptz,timestamptz,text), public.cancel_reservation(uuid), public.deliver_loan(uuid,text), public.return_loan(uuid,text,text), public.set_user_role(uuid,text) to authenticated;
commit;
