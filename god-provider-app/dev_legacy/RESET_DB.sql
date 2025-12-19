-- ⚠️ ATENÇÃO: ESSE SCRIPT APAGA E RECRIARÁ TODAS AS TABELAS DO SISTEMA
-- Use isso para corrigir qualquer erro de estrutura no banco de dados.

-- 1. Limpeza (Drop)
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop table if exists public.login_requests cascade;
drop table if exists public.prayer_participants cascade;
drop table if exists public.prayer_slots cascade;
drop table if exists public.prayer_weeks cascade;
drop table if exists public.schedule_slots cascade;
drop table if exists public.schedules cascade;
drop table if exists public.event_ministries cascade;
drop table if exists public.events cascade;
drop table if exists public.ministry_members cascade;
drop table if exists public.ministry_roles cascade;
drop table if exists public.ministries cascade;
drop table if exists public.users cascade;

-- 2. Recriação das Tabelas

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- USERS
create table public.users (
  id uuid references auth.users on delete cascade not null primary key,
  email text unique not null,
  full_name text,
  phone text,
  photo_url text,
  role text check (role in ('admin', 'leader', 'volunteer', 'member')) default 'member',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  active boolean default true
);

alter table public.users enable row level security;
create policy "Public profiles are viewable by everyone" on public.users for select using (true);
create policy "Users can update own profile" on public.users for update using (auth.uid() = id);

-- MINISTRIES
create table public.ministries (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- MINISTRY ROLES
create table public.ministry_roles (
  id uuid default uuid_generate_v4() primary key,
  ministry_id uuid references public.ministries(id) on delete cascade not null,
  name text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- MINISTRY MEMBERS
create table public.ministry_members (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.users(id) on delete cascade not null,
  ministry_id uuid references public.ministries(id) on delete cascade not null,
  role_type text check (role_type in ('leader', 'volunteer')) default 'volunteer',
  fixed_role_id uuid references public.ministry_roles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, ministry_id)
);

-- EVENTS
create table public.events (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  description text,
  start_time timestamp with time zone not null,
  end_time timestamp with time zone not null,
  location text,
  type text check (type in ('service', 'conference', 'course', 'other')) default 'service',
  created_by uuid references public.users(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- EVENT MINISTRIES
create table public.event_ministries (
  id uuid default uuid_generate_v4() primary key,
  event_id uuid references public.events(id) on delete cascade not null,
  ministry_id uuid references public.ministries(id) on delete cascade not null,
  status text check (status in ('pending', 'partial', 'completed')) default 'pending',
  unique(event_id, ministry_id)
);

-- SCHEDULES
create table public.schedules (
  id uuid default uuid_generate_v4() primary key,
  event_id uuid references public.events(id) on delete cascade not null,
  ministry_id uuid references public.ministries(id) on delete cascade not null,
  status text default 'draft',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(event_id, ministry_id)
);

-- SCHEDULE SLOTS
create table public.schedule_slots (
  id uuid default uuid_generate_v4() primary key,
  schedule_id uuid references public.schedules(id) on delete cascade not null,
  role_id uuid references public.ministry_roles(id),
  user_id uuid references public.users(id),
  notes text
);

-- PRAYER WEEKS
create table public.prayer_weeks (
  id uuid default uuid_generate_v4() primary key,
  start_date date not null,
  end_date date not null,
  active boolean default true
);

-- PRAYER SLOTS
create table public.prayer_slots (
  id uuid default uuid_generate_v4() primary key,
  week_id uuid references public.prayer_weeks(id) on delete cascade not null,
  day_of_week integer not null,
  start_time time not null,
  end_time time not null,
  unique(week_id, day_of_week, start_time)
);

-- PRAYER PARTICIPANTS
create table public.prayer_participants (
  id uuid default uuid_generate_v4() primary key,
  slot_id uuid references public.prayer_slots(id) on delete cascade not null,
  user_id uuid references public.users(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- LOGIN REQUESTS
create table public.login_requests (
  id uuid default uuid_generate_v4() primary key,
  email text not null,
  full_name text not null,
  phone text,
  status text check (status in ('pending', 'approved', 'rejected')) default 'pending',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Trigger de Criação de Usuário (Corrigido)
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, full_name, role)
  values (
    new.id, 
    new.email, 
    new.raw_user_meta_data->>'full_name',
    coalesce(new.raw_user_meta_data->>'role', 'member')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
