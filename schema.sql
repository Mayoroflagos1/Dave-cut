-- David's Cut: Supabase setup
-- OSM
-- Run this whole file once in Supabase > SQL Editor > New query > Run.
-- It creates the tables, the security rules and David's starting data.

-- 1. ADMINS --------------------------------------------------------------
-- Only people listed here can manage the site. Login accounts are created
-- in Supabase > Authentication > Users (see the bottom of this file).
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2. TABLES --------------------------------------------------------------
-- Public settings only. Never put secrets or private bank details here.
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id bigint generated always as identity primary key,
  name text not null,
  description text not null default '',
  price_ngn integer not null check (price_ngn >= 0),
  price_prefix text not null default '',          -- e.g. 'Up to'
  sort_order integer not null default 0,
  active boolean not null default true
);

create table if not exists public.styles (
  id bigint generated always as identity primary key,
  name text not null,
  description text not null default '',
  photo_path text,                                -- file in the style-photos bucket
  sort_order integer not null default 0,
  active boolean not null default true
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  client_name text not null check (char_length(client_name) between 1 and 80),
  client_phone text not null check (char_length(client_phone) between 7 and 20),
  service text not null,
  style text,
  booking_date date not null,
  slot_hour integer not null check (slot_hour between 0 and 23),
  address text not null check (char_length(address) between 1 and 300),
  notes text check (char_length(notes) <= 500),
  first_booking boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'done', 'cancelled')),
  transport_paid boolean not null default false
);

-- One booking per time slot, so two clients cannot take the same time.
create unique index if not exists bookings_one_per_slot
  on public.bookings (booking_date, slot_hour)
  where status <> 'cancelled';

-- Days or times David is off. slot_hour empty = the whole day.
create table if not exists public.blocked_slots (
  id bigint generated always as identity primary key,
  blocked_date date not null,
  slot_hour integer check (slot_hour between 0 and 23),
  reason text
);

-- 3. SECURITY (Row Level Security) ---------------------------------------
alter table public.admins        enable row level security;
alter table public.settings      enable row level security;
alter table public.services      enable row level security;
alter table public.styles        enable row level security;
alter table public.bookings      enable row level security;
alter table public.blocked_slots enable row level security;

-- Admins table: an admin can see their own row, nobody can edit it from the site.
create policy "admins read own row" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- Settings, services, styles: everyone reads, only admins change.
create policy "public reads settings" on public.settings
  for select using (true);
create policy "admin manages settings" on public.settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public reads active services" on public.services
  for select using (active or public.is_admin());
create policy "admin manages services" on public.services
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public reads active styles" on public.styles
  for select using (active or public.is_admin());
create policy "admin manages styles" on public.styles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Bookings: anyone can ask for a booking, but only admins can read or change them.
-- Clients can never read other people's names, phones or addresses.
create policy "anyone can request a booking" on public.bookings
  for insert to anon, authenticated
  with check (
    status = 'pending'
    and transport_paid = false
    and booking_date >= current_date
  );
create policy "admin manages bookings" on public.bookings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Blocked slots: admins only.
create policy "admin manages blocked slots" on public.blocked_slots
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 4. TAKEN TIMES FOR THE PUBLIC SITE ---------------------------------------
-- The booking form needs to grey out taken times without seeing anyone's details.
create or replace function public.unavailable_slots(from_date date, to_date date)
returns table (slot_date date, slot_hour integer)
language sql
stable
security definer
set search_path = public
as $$
  select booking_date, slot_hour
  from public.bookings
  where status <> 'cancelled' and booking_date between from_date and to_date
  union all
  select blocked_date, slot_hour
  from public.blocked_slots
  where blocked_date between from_date and to_date;
$$;

grant execute on function public.unavailable_slots(date, date) to anon, authenticated;

-- 5. PHOTO STORAGE ---------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('style-photos', 'style-photos', true)
on conflict (id) do nothing;

create policy "public reads style photos" on storage.objects
  for select using (bucket_id = 'style-photos');
create policy "admin manages style photos" on storage.objects
  for all to authenticated
  using (bucket_id = 'style-photos' and public.is_admin())
  with check (bucket_id = 'style-photos' and public.is_admin());

-- 6. STARTING DATA ---------------------------------------------------------
insert into public.settings (key, value) values
  ('whatsapp',             '"2349138495862"'),
  ('phone_display',        '"+234 913 849 5862"'),
  ('hours',                '{"open": 7, "close": 12, "days": [0,1,2,3,4,5,6]}'),
  ('first_booking_percent','10'),
  ('cancel_hours',         '12'),
  ('base_area',            '"Ayobo, Lagos"')
on conflict (key) do nothing;

insert into public.services (name, description, price_ngn, price_prefix, sort_order) values
  ('Cutting',        'Full haircut at your door',                                   2500,  '',       1),
  ('Beard and dye',  'Beard shaped and trimmed, with colour',                       5000,  '',       2),
  ('Tint',           'Hair tint, applied at home',                                  7000,  '',       3),
  ('Shape and dye',  'Clean shape-up with colour',                                  3000,  '',       4),
  ('Group or event', 'Weddings, groomsmen, family days, several people in one visit', 50000, 'Up to', 5);

insert into public.styles (name, description, sort_order) values
  ('Blonde tint low cut',        'Short low cut with a bleached blonde tint. Bold and clean.', 1),
  ('Red tint with line design',  'Curly top coloured red, faded sides and a razor line design.', 2),
  ('Waves with taper',           'Brushed waves on top with a clean taper and sharp temple.', 3),
  ('Curly top shape-up fade',    'Textured curls on top, faded sides and a crisp shape-up.', 4),
  ('Fade with beard shape-up',   'Afro on top with a high fade, plus the beard shaped to match.', 5),
  ('Low cut with sharp line-up', 'Even low cut with a straight, clean hairline. Beard optional.', 6),
  ('Bald and full beard',        'Smooth bald head with a full beard kept neat and defined.', 7);

-- 7. MAKE DAVID AN ADMIN (do this AFTER creating his login) ------------------
-- 1) Supabase > Authentication > Users > Add user > create David's email + password.
-- 2) Replace the email below with his, then run just this line:
--
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'david@example.com';
--
-- 3) Supabase > Authentication > Sign In / Providers: turn OFF "Allow new users to sign up",
--    so only accounts you create can log in.
