-- DIG DEEEP – Supabase 스키마와 서버 함수
-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 실행한다(여러 번 실행해도 됨).
-- 규칙은 js/net.js의 로컬 모의 서버와 같다:
--   · 저장(saves)은 save_put으로만 쓰며, 버전(rev)이 맞을 때만 덮어쓴다(안 맞으면 클라이언트가 받아서 병합 후 재시도).
--   · 거래소의 가격 범위(시세 50~300%)·수량(1~999 정수)·보유 수량·잔액은 서버에 저장된 진행 데이터로 검증한다.
--   · 판매 수수료 5%는 서버가 계산해 판매자 금액에서 뺀다.

create table if not exists public.items (
  id text primary key,
  value int not null,
  tradable boolean not null default true
);
insert into public.items (id, value, tradable) values
  ('conc', 10, true),
  ('cap', 5, true),
  ('coin10', 400, true),
  ('brick', 20, true),
  ('tile', 150, true),
  ('rebar', 400, true),
  ('wire', 600, true),
  ('bottle', 2500, true),
  ('sagi', 900, true),
  ('coinold', 3000, true),
  ('baekja', 0, false),
  ('gravel', 15, true),
  ('qpebble', 60, true),
  ('shell', 80, true),
  ('wood', 1200, true),
  ('gold', 9000, true),
  ('togi', 0, false),
  ('qgrain', 8, true),
  ('mica', 120, true),
  ('feld', 150, true),
  ('wchip', 40, true),
  ('qvein', 600, true),
  ('biotite', 500, true),
  ('garnet', 3500, true),
  ('fcrystal', 2000, true),
  ('pyrite', 4000, true),
  ('crystal', 15000, true),
  ('gblock', 25000, true),
  ('nblock', 18000, true),
  ('goldq', 150000, true),
  ('briquette', 8, true),
  ('marble', 1800, true),
  ('graphite', 1500, true),
  ('tourmaline', 6000, true)
on conflict (id) do update set value = excluded.value, tradable = excluded.tradable;

create table if not exists public.saves (
  user_id uuid primary key references auth.users on delete cascade,
  rev int not null default 0,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.listings (
  id bigint generated always as identity primary key,
  seller uuid not null references auth.users on delete cascade,
  item text not null references public.items(id),
  qty int not null check (qty between 1 and 999),
  price int not null check (price > 0),
  status text not null default 'open' check (status in ('open', 'sold', 'cancelled')),
  buyer uuid,
  fee int,
  at bigint not null,
  sold_at bigint
);
create index if not exists listings_open on public.listings (status, at desc);
create table if not exists public.trades (
  id bigint generated always as identity primary key,
  item text not null references public.items(id),
  price int not null,
  qty int not null,
  at bigint not null
);
create index if not exists trades_item on public.trades (item, at desc);

-- 읽기는 RLS로 제한하고, 쓰기는 아래 함수(security definer)로만 한다
alter table public.items enable row level security;
alter table public.saves enable row level security;
alter table public.listings enable row level security;
alter table public.trades enable row level security;
drop policy if exists items_read on public.items;     create policy items_read on public.items for select using (true);
drop policy if exists saves_read on public.saves;     create policy saves_read on public.saves for select using (auth.uid() = user_id);
drop policy if exists listings_read on public.listings; create policy listings_read on public.listings for select using (true);
drop policy if exists trades_read on public.trades;   create policy trades_read on public.trades for select using (true);

create or replace function public.dd_now() returns bigint language sql stable as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;
create or replace function public.dd_err(msg text) returns jsonb language sql immutable as $$ select jsonb_build_object('ok', false, 'err', msg) $$;

-- 저장: 기대한 버전(p_rev)일 때만 쓰기
create or replace function public.save_put(p_rev int, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if coalesce((p_data->>'money')::numeric, 0) < 0 or coalesce((p_data->>'money')::numeric, 0) > 1e12 then return dd_err('잘못된 저장 데이터'); end if;
  select rev into cur from saves where user_id = uid for update;
  if not found then
    if p_rev <> 0 then return jsonb_build_object('ok', false, 'rev', 0); end if;
    insert into saves (user_id, rev, data) values (uid, 1, p_data);
    return jsonb_build_object('ok', true, 'rev', 1);
  end if;
  if cur <> p_rev then return jsonb_build_object('ok', false, 'rev', cur); end if;
  update saves set rev = cur + 1, data = p_data, updated_at = now() where user_id = uid;
  return jsonb_build_object('ok', true, 'rev', cur + 1);
end $$;

-- 판매 등록: 서버 저장의 보유 수량에서 빼서 보관
create or replace function public.market_list(p_item text, p_qty int, p_price int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it items; s saves; have int; nopen int; nid bigint;
begin
  if uid is null then return dd_err('로그인이 필요해요'); end if;
  select * into it from items where id = p_item;
  if not found or not it.tradable then return dd_err('거래할 수 없는 물건이에요'); end if;
  if p_qty is null or p_qty < 1 or p_qty > 999 then return dd_err('수량은 1~999개 정수여야 해요'); end if;
  if p_price is null or p_price < greatest(1, ceil(it.value * 0.5)) or p_price > greatest(1, floor(it.value * 3)) then return dd_err('가격은 시세의 50%~300% 안이어야 해요'); end if;
  select count(*) into nopen from listings where seller = uid and status = 'open';
  if nopen >= 20 then return dd_err('동시에 올릴 수 있는 매물은 20개까지예요'); end if;
  select * into s from saves where user_id = uid for update;
  if not found then return dd_err('서버에 저장된 진행이 없어요'); end if;
  have := coalesce((s.data->'inv'->>p_item)::int, 0);
  if have < p_qty then return dd_err('서버에 기록된 보유 수량보다 많아요'); end if;
  update saves set rev = rev + 1, updated_at = now(),
    data = data || jsonb_build_object('inv', coalesce(data->'inv', '{}'::jsonb) || jsonb_build_object(p_item, have - p_qty))
    where user_id = uid;
  insert into listings (seller, item, qty, price, at) values (uid, p_item, p_qty, p_price, dd_now()) returning id into nid;
  return jsonb_build_object('ok', true, 'id', nid);
end $$;

-- 구매: 매물을 잠그고 잔액 확인 → 구매자 돈·가방, 판매자 돈(수수료 5% 제외) 갱신, 체결 기록
create or replace function public.market_buy(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l listings; b saves; total bigint; v_fee int; have int;
begin
  if uid is null then return dd_err('로그인이 필요해요'); end if;
  select * into l from listings where id = p_id for update;
  if not found or l.status <> 'open' then return dd_err('이미 팔린 매물이에요'); end if;
  if l.seller = uid then return dd_err('내 매물은 살 수 없어요'); end if;
  total := l.price::bigint * l.qty; v_fee := ceil(total * 0.05);
  select * into b from saves where user_id = uid for update;
  if not found then return dd_err('서버에 저장된 진행이 없어요'); end if;
  if coalesce((b.data->>'money')::numeric, 0) < total then return dd_err('서버에 기록된 잔액이 부족해요'); end if;
  have := coalesce((b.data->'inv'->>l.item)::int, 0);
  update saves set rev = rev + 1, updated_at = now(),
    data = data || jsonb_build_object('money', (data->>'money')::numeric - total,
                                      'inv', coalesce(data->'inv', '{}'::jsonb) || jsonb_build_object(l.item, have + l.qty),
                                      'dex', coalesce(data->'dex', '{}'::jsonb) || jsonb_build_object(l.item, 1))
    where user_id = uid;
  update saves set rev = rev + 1, updated_at = now(),
    data = data || jsonb_build_object('money', coalesce((data->>'money')::numeric, 0) + total - v_fee)
    where user_id = l.seller;
  update listings set status = 'sold', buyer = uid, fee = v_fee, sold_at = dd_now() where id = p_id;
  insert into trades (item, price, qty, at) values (l.item, l.price, l.qty, dd_now());
  return jsonb_build_object('ok', true, 'item', l.item, 'qty', l.qty, 'total', total);
end $$;

-- 내리기: 보관한 물건을 서버 저장의 가방으로 돌려줌
create or replace function public.market_cancel(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l listings; have int;
begin
  select * into l from listings where id = p_id for update;
  if not found or l.seller <> uid or l.status <> 'open' then return dd_err('내릴 수 없는 매물이에요'); end if;
  update listings set status = 'cancelled' where id = p_id;
  select coalesce((data->'inv'->>l.item)::int, 0) into have from saves where user_id = uid for update;
  update saves set rev = rev + 1, updated_at = now(),
    data = data || jsonb_build_object('inv', coalesce(data->'inv', '{}'::jsonb) || jsonb_build_object(l.item, coalesce(have, 0) + l.qty))
    where user_id = uid;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.save_put(int, jsonb), public.market_list(text, int, int), public.market_buy(bigint), public.market_cancel(bigint) from public, anon;
grant execute on function public.save_put(int, jsonb), public.market_list(text, int, int), public.market_buy(bigint), public.market_cancel(bigint) to authenticated;
