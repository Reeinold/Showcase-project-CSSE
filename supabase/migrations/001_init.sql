-- =====================================================================
-- Showcase Project-CSSE — skema awal Supabase
-- Jalankan di Supabase Dashboard → SQL Editor (sekali, berurutan).
-- Menggantikan data dummy di js/app.js (PROJECTS & SUBMISSIONS).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- profiles: 1 baris per user auth (email/password maupun Google OAuth)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null unique,
  full_name     text not null default '',
  avatar_url    text,
  role          text not null default 'mahasiswa'
                check (role in ('mahasiswa', 'admin')),
  -- data verifikasi mahasiswa (form 05 · Verifikasi mahasiswa)
  nim           text unique,
  umur          int  check (umur is null or umur between 10 and 100),
  angkatan      int,                       -- 2 digit pertama NIM, mis. 2701… → 27
  semester      int  check (semester is null or semester between 1 and 14),
  program_study text not null default 'Software Engineering',
  verified_at   timestamptz,
  created_at    timestamptz not null default now()
);

-- Profil otomatis dibuat setiap user baru sign-up (termasuk Google OAuth).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- projects: pengajuan mahasiswa yang dimoderasi admin
-- status memakai label UI saat ini agar frontend tinggal memetakan data.
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references public.profiles (id) on delete cascade,
  name          text not null,
  slug          text not null unique,
  category      text not null check (category in ('Web App', 'Mobile', 'Data')),
  description   text not null default '',
  tags          text[] not null default '{}',
  demo_url      text,
  repo_url      text,
  video_url     text,
  extra_url     text,
  -- statistik kecil di kartu pratinjau, mis. [{"label":"Ruang A","value":"Tersedia"}]
  preview_stats jsonb not null default '[]'::jsonb,
  is_featured   boolean not null default false,
  status        text not null default 'Menunggu review'
                check (status in ('Menunggu review', 'Terbit', 'Perlu revisi')),
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists projects_status_idx on public.projects (status);
create index if not exists projects_owner_idx  on public.projects (owner_id);

-- ---------------------------------------------------------------------
-- moderation_reviews: jejak aksi admin (terbit / minta revisi)
-- ---------------------------------------------------------------------
create table if not exists public.moderation_reviews (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id),
  action      text not null check (action in ('Terbit', 'Perlu revisi')),
  note        text,
  created_at  timestamptz not null default now()
);

-- updated_at otomatis
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch
  before update on public.projects
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Storage (opsional): bucket gambar project — baca publik, tulis pemilik
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('project-images', 'project-images', true)
on conflict (id) do nothing;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles           enable row level security;
alter table public.projects           enable row level security;
alter table public.moderation_reviews enable row level security;

-- profiles
create policy "Profil bisa dibaca pemilik & admin"
  on public.profiles for select
  using (id = auth.uid() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "Profil bisa diubah pemilik"
  on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
-- Catatan: cegah eskalasi role lewat trigger/API terpisah bila diperlukan;
-- role hanya diubah admin lewat SQL Editor (lihat docs/AUTH-SUPABASE.md).

-- projects
create policy "Project terbit bisa dibaca semua orang"
  on public.projects for select
  using (status = 'Terbit');

create policy "Pemilik & admin bisa membaca semua pengajuannya"
  on public.projects for select
  using (owner_id = auth.uid() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "Mahasiswa bisa mengirim pengajuan"
  on public.projects for insert
  with check (owner_id = auth.uid() and status = 'Menunggu review');

create policy "Pemilik bisa mengubah draft-nya, admin bisa semua"
  on public.projects for update
  using (owner_id = auth.uid() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (owner_id = auth.uid() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "Pemilik & admin bisa menghapus"
  on public.projects for delete
  using (owner_id = auth.uid() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- moderation_reviews: hanya admin yang menulis & membaca log moderasi
create policy "Admin mengelola log moderasi"
  on public.moderation_reviews for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
