begin;
select plan(12);

insert into public.books (id, gutenberg_id, title, author, category) values ('t1', 900001, 'T', 'A', 'Science');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'reader@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'other@test.local');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';

-- Download card: the sixth guest download and the eleventh member download are refused.
select lives_ok($$select public.take_download(null, 'guest-test-000000001', 't1', 5) from generate_series(1, 5)$$, 'five guest downloads are recorded');
select is((select download_id from public.take_download(null, 'guest-test-000000001', 't1', 5)), null::bigint, 'the sixth guest download is refused');
select lives_ok($$select public.take_download('00000000-0000-0000-0000-00000000000b', null, 't1', 10) from generate_series(1, 10)$$, 'ten member downloads are recorded');
select is((select download_id from public.take_download('00000000-0000-0000-0000-00000000000b', null, 't1', 10)), null::bigint, 'the eleventh member download is refused');
select throws_ok($$select public.take_download(null, null, 't1', 5)$$, 'exactly one of user or guest is required', 'a card needs one owner');

-- Guest claim: copies once, never twice, never to a second account.
select is((select public.claim_guest('00000000-0000-0000-0000-00000000000c', 'guest-test-000000001', 10)), 5, 'the guest card is copied once');
select is((select public.claim_guest('00000000-0000-0000-0000-00000000000c', 'guest-test-000000001', 10)), 0, 'a second claim copies nothing');
select is((select public.claim_guest('00000000-0000-0000-0000-00000000000b', 'guest-test-000000001', 10)), 0, 'another account cannot claim the same guest card');

-- Rate limit counter
select is((select public.rate_hit('test-key', 2, 60)), false, 'first hit passes');
select is((select (public.rate_hit('test-key', 2, 60), public.rate_hit('test-key', 2, 60))::text), '(f,t)', 'the third hit is limited');

-- Row-level security does not recurse and does not leak
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select is((select count(*)::int from public.profiles), 1, 'a reader sees only their own profile');
select throws_ok($$update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000b'$$, '42501', null, 'a reader cannot make themselves admin');

select * from finish();
rollback;
