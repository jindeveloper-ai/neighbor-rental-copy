create table public.rental_items (
  item_id uuid primary key default gen_random_uuid(),
  item_name text not null check (char_length(btrim(item_name)) > 0),
  category_id text not null check (
    category_id in ('TOOL', 'CAMPING', 'APPLIANCE', 'HOME', 'ETC', 'ELECTRONICS')
  ),
  description text not null check (char_length(btrim(description)) > 0),
  condition text not null check (
    condition in ('새 상품 수준', '양호', '사용감 있음')
  ),
  daily_price integer not null check (daily_price > 0),
  image_url text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  rental_status text not null default '대여가능' check (
    rental_status in ('대여가능', '예약가능', '대여중')
  ),
  created_at timestamptz not null default now()
);

alter table public.rental_items enable row level security;

grant select on public.rental_items to anon, authenticated;
grant insert on public.rental_items to authenticated;

create policy "Anyone can read rental items"
  on public.rental_items
  for select
  to anon, authenticated
  using (true);

create policy "Users can register their own rental items"
  on public.rental_items
  for insert
  to authenticated
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('rental-images', 'rental-images', true)
on conflict (id) do nothing;

create policy "Authenticated users can upload their own rental images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'rental-images'
    and split_part(name, '/', 1) = auth.uid()::text
  );
