-- Hardening: atomic download card, one-time guest claim, non-recursive admin policies, shared rate limits.

alter table public.downloads add column claimed_by uuid;

-- Role lookups run as the table owner, so a policy on profiles can ask "is this person an admin?"
-- without reading profiles through its own policy again (which Postgres rejects as infinite recursion).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin');
$$;

create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.role from public.profiles as p where p.id = auth.uid();
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.my_role() from public;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.my_role() to authenticated, service_role;

drop policy books_admin_all on public.books;
create policy books_admin_all on public.books
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy profiles_read on public.profiles;
create policy profiles_read on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role());

drop policy downloads_read_own on public.downloads;
create policy downloads_read_own on public.downloads
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy downloads_admin_delete on public.downloads;
create policy downloads_admin_delete on public.downloads
  for delete to authenticated
  using (public.is_admin());

drop policy books_admin_storage on storage.objects;
create policy books_admin_storage on storage.objects
  for all to authenticated
  using (bucket_id = 'books' and public.is_admin())
  with check (bucket_id = 'books' and public.is_admin());

-- Readers can no longer write download rows (or any profile column but their name) straight through the API.
drop policy downloads_insert_own on public.downloads;
revoke insert on public.downloads from authenticated;
revoke update on public.profiles from authenticated;
grant update (name) on public.profiles to authenticated;

-- Count and insert in one locked step, so parallel requests cannot pass the same check.
create or replace function public.take_download(p_user uuid, p_guest text, p_book text, p_limit integer)
returns table (download_id bigint, used integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer;
  v_id bigint;
begin
  if (p_user is null) = (p_guest is null) then
    raise exception 'exactly one of user or guest is required';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(coalesce(p_user::text, 'guest:' || p_guest), 0));
  select count(*) into v_used
  from public.downloads as d
  where (p_user is not null and d.user_id = p_user) or (p_user is null and d.guest_id = p_guest);
  if v_used >= p_limit then
    return query select null::bigint, v_used;
    return;
  end if;
  insert into public.downloads (user_id, guest_id, book_id)
  values (p_user, p_guest, p_book)
  returning id into v_id;
  return query select v_id, v_used + 1;
end;
$$;

-- A guest card is copied onto an account once. Every guest row is marked afterwards, so calling it again,
-- or from a second account, copies nothing.
create or replace function public.claim_guest(p_user uuid, p_guest text, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room integer;
  v_copied integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('guest:' || p_guest, 0));
  select greatest(0, p_limit - count(*)) into v_room from public.downloads as d where d.user_id = p_user;
  with picked as (
    select d.id, d.book_id, d.downloaded_at
    from public.downloads as d
    where d.guest_id = p_guest and d.claimed_by is null
    order by d.downloaded_at, d.id
    limit v_room
  ), copied as (
    insert into public.downloads (user_id, book_id, downloaded_at)
    select p_user, book_id, downloaded_at from picked
    returning 1
  )
  select count(*) into v_copied from copied;
  update public.downloads set claimed_by = p_user where guest_id = p_guest and claimed_by is null;
  return v_copied;
end;
$$;

-- Counters shared by every server instance. Returns true when the caller is over the limit.
create table public.rate_limits (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);
alter table public.rate_limits enable row level security;
grant select, insert, update, delete on public.rate_limits to service_role;

create or replace function public.rate_hit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if random() < 0.01 then
    delete from public.rate_limits where reset_at < now() - interval '1 day';
  end if;
  insert into public.rate_limits as r (key, count, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    count = case when r.reset_at <= now() then 1 else r.count + 1 end,
    reset_at = case when r.reset_at <= now() then now() + make_interval(secs => p_window_seconds) else r.reset_at end
  returning r.count into v_count;
  return v_count > p_max;
end;
$$;

revoke all on function public.take_download(uuid, text, text, integer) from public;
revoke all on function public.claim_guest(uuid, text, integer) from public;
revoke all on function public.rate_hit(text, integer, integer) from public;
grant execute on function public.take_download(uuid, text, text, integer) to service_role;
grant execute on function public.claim_guest(uuid, text, integer) to service_role;
grant execute on function public.rate_hit(text, integer, integer) to service_role;
