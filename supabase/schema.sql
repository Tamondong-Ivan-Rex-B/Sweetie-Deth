-- Sweetie Deth — Supabase Database & Storage Setup
-- Run this SQL in your Supabase Dashboard -> SQL Editor

create extension if not exists pgcrypto;

-- 1. Products table
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  serial_code text not null unique,
  title text not null,
  description text not null default '',
  price numeric(10, 2) not null check (price >= 0),
  gender text not null check (gender in ('men', 'women', 'unisex')),
  category text not null,
  sizes text[] not null default array['Free Size'],
  image_url text not null,
  images text[] not null default array[]::text[],
  stock_count integer not null default 10 check (stock_count >= 0),
  in_stock boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migration if products table already existed from an earlier version
alter table public.products
  add column if not exists images text[] not null default array[]::text[];

alter table public.products
  add column if not exists stock_count integer not null default 10 check (stock_count >= 0);

create index if not exists products_serial_code_idx on public.products (serial_code);
create index if not exists products_gender_category_idx on public.products (gender, category);

-- Automatically keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- 2. Table Privileges & Row Level Security (RLS)
-- PostgreSQL requires explicit GRANTs in addition to RLS policies
grant usage on schema public to anon, authenticated;

grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

alter table public.products enable row level security;

-- Public buyers can read all products without signing in
drop policy if exists "Public can view products" on public.products;
create policy "Public can view products"
  on public.products
  for select
  to anon, authenticated
  using (true);

-- Only signed-in admin users can insert, update, or delete listings
drop policy if exists "Authenticated admin can insert products" on public.products;
create policy "Authenticated admin can insert products"
  on public.products
  for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated admin can update products" on public.products;
create policy "Authenticated admin can update products"
  on public.products
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated admin can delete products" on public.products;
create policy "Authenticated admin can delete products"
  on public.products
  for delete
  to authenticated
  using (true);

-- 3. Storage bucket for product photos
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Authenticated admin can upload product images" on storage.objects;
create policy "Authenticated admin can upload product images"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'product-images');

drop policy if exists "Authenticated admin can update product images" on storage.objects;
create policy "Authenticated admin can update product images"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Authenticated admin can delete product images" on storage.objects;
create policy "Authenticated admin can delete product images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'product-images');

-- 4. Quotes table (buyers insert on PDF export; only admin can read/manage)
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_ref text not null unique,
  buyer_name text not null default '',
  buyer_contact text not null default '',
  buyer_notes text not null default '',
  items jsonb not null default '[]'::jsonb,
  total_pieces integer not null default 0 check (total_pieces >= 0),
  total_amount numeric(10, 2) not null default 0 check (total_amount >= 0),
  status text not null default 'new' check (status in ('new', 'reviewed', 'completed')),
  created_at timestamptz not null default now()
);

create index if not exists quotes_ref_idx on public.quotes (quote_ref);
create index if not exists quotes_created_at_idx on public.quotes (created_at desc);

grant insert on table public.quotes to anon, authenticated;
grant select, update, delete on table public.quotes to authenticated;

alter table public.quotes enable row level security;

drop policy if exists "Buyers can submit non-empty quotes" on public.quotes;
create policy "Buyers can submit non-empty quotes"
  on public.quotes
  for insert
  to anon, authenticated
  with check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0);

drop policy if exists "Authenticated admin can view quotes" on public.quotes;
create policy "Authenticated admin can view quotes"
  on public.quotes
  for select
  to authenticated
  using (true);

drop policy if exists "Authenticated admin can update quotes" on public.quotes;
create policy "Authenticated admin can update quotes"
  on public.quotes
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated admin can delete quotes" on public.quotes;
create policy "Authenticated admin can delete quotes"
  on public.quotes
  for delete
  to authenticated
  using (true);

