-- QuadraLib library: accounts, catalog, download cards, favorites, private book files.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table public.books (
  id text primary key,
  gutenberg_id integer not null unique,
  title text not null,
  author text not null,
  category text not null,
  year integer,
  description text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.downloads (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete cascade,
  guest_id text,
  book_id text not null references public.books (id),
  downloaded_at timestamptz not null default now(),
  constraint downloads_one_owner check ((user_id is null) <> (guest_id is null))
);

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  book_id text not null references public.books (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create index downloads_user_idx on public.downloads (user_id, downloaded_at);
create index downloads_guest_idx on public.downloads (guest_id, downloaded_at);
create index books_category_idx on public.books (category);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1), 'Reader')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.downloads enable row level security;
alter table public.favorites enable row level security;

create policy books_read_catalog on public.books
  for select to anon, authenticated
  using (archived = false);

create policy books_admin_all on public.books
  for all to authenticated
  using (exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin'));

create policy profiles_read on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin')
  );

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles as p where p.id = auth.uid())
  );

create policy downloads_read_own on public.downloads
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin')
  );

create policy downloads_insert_own on public.downloads
  for insert to authenticated
  with check (user_id = auth.uid() and guest_id is null);

create policy downloads_admin_delete on public.downloads
  for delete to authenticated
  using (exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin'));

create policy favorites_own on public.favorites
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select on public.books to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert on public.downloads to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.books, public.profiles, public.downloads, public.favorites to service_role;

insert into storage.buckets (id, name, public)
values ('books', 'books', false)
on conflict (id) do nothing;

create policy books_admin_storage on storage.objects
  for all to authenticated
  using (
    bucket_id = 'books'
    and exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin')
  )
  with check (
    bucket_id = 'books'
    and exists (select 1 from public.profiles as p where p.id = auth.uid() and p.role = 'admin')
  );
