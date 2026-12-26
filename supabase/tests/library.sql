begin;
select plan(15);

select has_table('public', 'books', 'catalog table exists');
select col_is_pk('public', 'books', 'id', 'book id is the primary key');
select has_table('public', 'downloads', 'download card table exists');
select has_table('public', 'favorites', 'favorites table exists');
select ok(
  (select relrowsecurity from pg_class join pg_namespace on pg_namespace.oid = pg_class.relnamespace where nspname = 'public' and relname = 'books'),
  'books row security is on'
);
select ok(
  (select relrowsecurity from pg_class join pg_namespace on pg_namespace.oid = pg_class.relnamespace where nspname = 'public' and relname = 'downloads'),
  'downloads row security is on'
);
select ok(
  (select relrowsecurity from pg_class join pg_namespace on pg_namespace.oid = pg_class.relnamespace where nspname = 'public' and relname = 'favorites'),
  'favorites row security is on'
);
select ok(
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'downloads' and policyname = 'downloads_admin_delete') = 1,
  'only the admin policy can delete downloads'
);

select throws_ok(
  $$insert into public.downloads (book_id) values ('book-test')$$,
  '23503',
  'a download needs a real book'
);

insert into public.books (id, gutenberg_id, title, author, category)
values ('book-test', 999999001, 'Test book', 'Tester', 'Literature');

select throws_ok(
  $$insert into public.downloads (book_id) values ('book-test')$$,
  '23514',
  'a download needs exactly one owner'
);

select throws_ok(
  $$insert into public.downloads (user_id, guest_id, book_id) values ('00000000-0000-0000-0000-000000000001', 'guest-1234567890abcd', 'book-test')$$,
  '23514',
  'a download cannot belong to a reader and a guest'
);

select is(
  (select used from public.take_download(null, 'guest-1234567890abcd', 'book-test', 1)),
  1,
  'the first guest download is counted against the limit'
);

select is(
  (select download_id from public.take_download(null, 'guest-1234567890abcd', 'book-test', 1)),
  null,
  'the guest limit blocks another download'
);

set local role anon;

select is(
  (select count(*)::integer from public.downloads),
  0,
  'anonymous clients cannot read download rows'
);

select throws_ok(
  $$insert into public.favorites (user_id, book_id) values ('00000000-0000-0000-0000-000000000001', 'book-test')$$,
  '42501',
  'anonymous clients cannot save favorites'
);

select * from finish();
rollback;
