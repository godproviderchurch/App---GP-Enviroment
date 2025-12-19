-- =================================================================================
-- GOD PROVIDER APP - SCRIPT DE INSTALAÇÃO COMPLETO (V1.1 CORRIGIDO)
-- =================================================================================
-- Este script faz TUDO: cria tabelas, funções, permissões, storage e segurança.
-- Execute em um banco Supabase vazio.
-- =================================================================================

-- [PARTE 1] EXTENSÕES E ESTRUTURA BASE
-- =================================================================================

-- 1.1 Extensões
create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;

-- 1.2 Limpeza preventiva (caso o usuário tente rodar em cima de um banco sujo)
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

-- =================================================================================
-- [PARTE 2] TABELAS PRINCIPAIS
-- =================================================================================

-- 2.1 Tabela de Usuários (Estendendo Auth)
create table if not exists public.users (
  id uuid references auth.users on delete cascade not null primary key,
  email text unique not null,
  full_name text,
  phone text,
  photo_url text,
  role text default 'member', -- Constraint adicionada no final via FK
  approved boolean default false,
  led_ministry_ids uuid[] default '{}',
  must_change_password boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  active boolean default true
);

comment on column public.users.led_ministry_ids is 'Array de IDs dos ministérios que este usuário lidera (apenas para role=leader)';
comment on column public.users.must_change_password is 'Flag to force user to change password on next login';

-- RLS Usuários
alter table public.users enable row level security;
create policy "Public profiles are viewable by everyone" on public.users for select using (true);
create policy "Users can update own profile" on public.users for update using (auth.uid() = id);
create policy "Admins can update users" on public.users for update to authenticated
using (exists (select 1 from public.users where id = auth.uid() and role = 'admin'));

-- 2.2 Tabela de Cargos/Permissões do Sistema
create table if not exists public.roles (
  id uuid primary key default uuid_generate_v4(),
  name text unique not null,
  label text not null,
  description text,
  access_level text not null check (access_level in ('admin', 'leader', 'coordinator', 'volunteer', 'member')),
  is_system boolean default false,
  color text default '#0ea5e9',
  created_at timestamp with time zone default now()
);

-- Vincular users.role -> roles.name
alter table public.users add constraint users_role_fkey 
foreign key (role) references public.roles(name)
on update cascade on delete set default;

-- RLS Roles
alter table public.roles enable row level security;
create policy "Everyone can view roles" on public.roles for select to authenticated using (true);
create policy "Admins can insert roles" on public.roles for insert to authenticated
with check (exists (select 1 from public.users where id = auth.uid() and role = 'admin'));
create policy "Admins can update roles" on public.roles for update to authenticated
using (exists (select 1 from public.users where id = auth.uid() and role = 'admin'));
create policy "Admins can delete roles" on public.roles for delete to authenticated
using (exists (select 1 from public.users where id = auth.uid() and role = 'admin') and is_system = false);

-- Dados iniciais de Roles
insert into public.roles (name, label, description, access_level, is_system, color) values
('admin', 'Administrador', 'Acesso total ao sistema', 'admin', true, '#ef4444'),
('leader', 'Líder', 'Gerencia escalas e membros', 'leader', true, '#8b5cf6'),
('coordinator', 'Coordenador', 'Gerencia escalas', 'coordinator', true, '#8b5cf6'),
('volunteer', 'Voluntário', 'Visualiza escalas e marca indisponibilidade', 'volunteer', true, '#3b82f6'),
('member', 'Membro', 'Acesso básico', 'member', true, '#6b7280')
on conflict (name) do nothing;

-- 2.3 Códigos de Acesso (para registro controlado)
create table if not exists public.access_codes (
    id uuid default gen_random_uuid() primary key,
    code text not null unique,
    description text,
    active boolean default true,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    created_by uuid references auth.users(id)
);

-- RLS Access Codes
alter table public.access_codes enable row level security;
create policy "Admins can do everything on access_codes" on public.access_codes for all
using (exists (select 1 from public.users where id = auth.uid() and role = 'admin'));
create policy "Anyone can read active codes" on public.access_codes for select using (active = true);

-- 2.4 Ministérios
create table if not exists public.ministries (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  color text default '#6366f1',
  active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.5 Funções/Cargos de Ministério
create table if not exists public.ministry_roles (
  id uuid default uuid_generate_v4() primary key,
  ministry_id uuid references public.ministries(id) on delete cascade not null,
  name text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.6 Membros de Ministério
create table if not exists public.ministry_members (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.users(id) on delete cascade not null,
  ministry_id uuid references public.ministries(id) on delete cascade not null,
  role_type text check (role_type in ('leader', 'volunteer')) default 'volunteer',
  fixed_role_id uuid references public.ministry_roles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, ministry_id)
);

-- 2.7 Eventos
create table if not exists public.events (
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

-- 2.8 Ministérios do Evento
create table if not exists public.event_ministries (
  id uuid default uuid_generate_v4() primary key,
  event_id uuid references public.events(id) on delete cascade not null,
  ministry_id uuid references public.ministries(id) on delete cascade not null,
  status text check (status in ('pending', 'partial', 'completed')) default 'pending',
  unique(event_id, ministry_id)
);

-- 2.9 Escalas (Schedules)
create table if not exists public.schedules (
  id uuid default uuid_generate_v4() primary key,
  event_id uuid references public.events(id) on delete cascade not null,
  ministry_id uuid references public.ministries(id) on delete cascade not null,
  status text default 'draft',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(event_id, ministry_id)
);

-- 2.10 Vagas na Escala (Slots) - INCLUINDO CONFIRMAÇÃO
create table if not exists public.schedule_slots (
  id uuid default uuid_generate_v4() primary key,
  schedule_id uuid references public.schedules(id) on delete cascade not null,
  role_id uuid references public.ministry_roles(id),
  user_id uuid references public.users(id),
  notes text,
  confirmed boolean default false,
  confirmed_at timestamp with time zone
);

-- 2.11 Torre de Oração (Semanas)
create table if not exists public.prayer_weeks (
  id uuid default uuid_generate_v4() primary key,
  start_date date not null,
  end_date date not null,
  active boolean default true
);

-- 2.12 Torre de Oração (Slots de Tempo)
create table if not exists public.prayer_slots (
  id uuid default uuid_generate_v4() primary key,
  week_id uuid references public.prayer_weeks(id) on delete cascade not null,
  day_of_week integer not null,
  start_time time not null,
  end_time time not null,
  unique(week_id, day_of_week, start_time)
);

-- 2.13 Torre de Oração (Participantes)
create table if not exists public.prayer_participants (
  id uuid default uuid_generate_v4() primary key,
  slot_id uuid references public.prayer_slots(id) on delete cascade not null,
  user_id uuid references public.users(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.14 Indisponibilidade de Voluntários
create table if not exists public.user_unavailability (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text,
  created_at timestamp with time zone default now(),
  constraint valid_date_range check (end_date >= start_date)
);

create index if not exists idx_user_unavailability_user_id on public.user_unavailability(user_id);
create index if not exists idx_user_unavailability_dates on public.user_unavailability(start_date, end_date);

-- RLS User Unavailability
alter table public.user_unavailability enable row level security;
create policy "Users can view their own unavailability" on public.user_unavailability for select to authenticated
using (auth.uid() = user_id or exists (select 1 from public.users where id = auth.uid() and role in ('admin', 'leader')));
create policy "Users can create their own unavailability" on public.user_unavailability for insert to authenticated
with check (auth.uid() = user_id);
create policy "Users can update their own unavailability" on public.user_unavailability for update to authenticated
using (auth.uid() = user_id);
create policy "Users can delete their own unavailability" on public.user_unavailability for delete to authenticated
using (auth.uid() = user_id);

-- 2.15 Avisos (Dashboard)
create table if not exists public.announcements (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  content text not null,
  priority text check (priority in ('low', 'medium', 'high')) default 'medium',
  active boolean default true,
  created_by uuid references public.users(id),
  created_at timestamp with time zone default now()
);

-- RLS Announcements
alter table public.announcements enable row level security;
create policy "Everyone can view active announcements" on public.announcements for select to authenticated
using (active = true or exists (select 1 from public.users where id = auth.uid() and role = 'admin'));
create policy "Admins can manage announcements" on public.announcements for all to authenticated
using (exists (select 1 from public.users where id = auth.uid() and role = 'admin'));

-- 2.16 Mensagens Pastorais (Dashboard)
create table if not exists public.pastoral_messages (
  id uuid primary key default uuid_generate_v4(),
  title text,
  content text not null,
  reference text,
  active boolean default true,
  created_at timestamp with time zone default now()
);

-- RLS Pastoral Messages
alter table public.pastoral_messages enable row level security;
create policy "Everyone can view active pastoral messages" on public.pastoral_messages for select to authenticated
using (active = true or exists (select 1 from public.users where id = auth.uid() and role = 'admin'));
create policy "Admins can manage pastoral messages" on public.pastoral_messages for all to authenticated
using (exists (select 1 from public.users where id = auth.uid() and role = 'admin'));

-- =================================================================================
-- [PARTE 3] AUTOMATIZAÇÃO DE USUÁRIOS (Triggers)
-- =================================================================================

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, full_name, role, approved)
  values (
    new.id, 
    new.email, 
    new.raw_user_meta_data->>'full_name',
    coalesce(new.raw_user_meta_data->>'role', 'member'),
    false
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =================================================================================
-- [PARTE 4] FUNÇÕES ADMINISTRATIVAS (Secure RPCs)
-- =================================================================================

-- 4.1 Função: Deletar Usuário
create or replace function admin_delete_user(target_user_id uuid)
returns void language plpgsql security definer as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Acesso negado.';
  end if;
  delete from auth.users where id = target_user_id;
end;
$$;

-- 4.2 Função: Alterar Senha
create or replace function admin_update_password(target_user_id uuid, new_password text)
returns void language plpgsql security definer as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Acesso negado.';
  end if;
  update auth.users
  set encrypted_password = crypt(new_password, gen_salt('bf'))
  where id = target_user_id;
end;
$$;

-- 4.3 Função: Aprovar Usuário
create or replace function public.admin_update_user_approval(target_user_id uuid, is_approved boolean)
returns void language plpgsql security definer as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Acesso negado.';
  end if;
  update public.users set approved = is_approved where id = target_user_id;
end;
$$;

-- 4.4 Função: Validar Código de Acesso
create or replace function public.validate_access_code(code_to_check text)
returns boolean as $$
begin
    return exists (
        select 1 from public.access_codes 
        where code = code_to_check and active = true
    );
end;
$$ language plpgsql security definer;

grant execute on function public.validate_access_code(text) to authenticated;
grant execute on function public.validate_access_code(text) to anon;

-- 4.5 Função de Trigger: Verificar Indisponibilidade na Escala (CORRIGIDO)
create or replace function public.check_user_availability_before_schedule()
returns trigger as $$
declare
  event_start_date date;
  event_end_date date;
  conflict_count int;
begin
  if new.user_id is null then
    return new;
  end if;
  
  select 
    date(e.start_time),
    date(e.end_time)
  into 
    event_start_date,
    event_end_date
  from public.events e
  inner join public.schedules s on s.event_id = e.id
  where s.id = new.schedule_id;
  
  if event_start_date is null then
    return new;
  end if;
  
  select count(*)
  into conflict_count
  from public.user_unavailability
  where user_id = new.user_id
    and (start_date <= event_end_date and end_date >= event_start_date);
  
  if conflict_count > 0 then
    raise exception 'Usuário indisponível: Esta pessoa marcou indisponibilidade para o período do evento (% a %)', event_start_date, event_end_date;
  end if;
  
  return new;
end;
$$ language plpgsql;

create trigger check_availability_on_schedule_insert
  before insert on public.schedule_slots
  for each row
  execute function public.check_user_availability_before_schedule();

create trigger check_availability_on_schedule_update
  before update of user_id on public.schedule_slots
  for each row
  when (old.user_id is distinct from new.user_id)
  execute function public.check_user_availability_before_schedule();

-- 4.6 Função: Atualizar Cargo (Admin)
create or replace function public.admin_update_user_role(target_user_id uuid, new_role text)
returns void language plpgsql security definer as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Acesso negado.';
  end if;
  
  if not exists (select 1 from public.roles where name = new_role) then
    raise exception 'Cargo inválido: %', new_role;
  end if;
  
  update public.users set role = new_role where id = target_user_id;
end;
$$;

-- =================================================================================
-- [PARTE 5] STORAGE (Buckets de Imagens)
-- =================================================================================

-- 5.1 Criar bucket 'avatars'
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- 5.2 Políticas de Storage
create policy "Users can upload their own avatar" on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users can update their own avatar" on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users can delete their own avatar" on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Anyone can view avatars" on storage.objects for select to public
using (bucket_id = 'avatars');

-- =================================================================================
-- FIM DA INSTALAÇÃO
-- =================================================================================

notify pgrst, 'reload config';
