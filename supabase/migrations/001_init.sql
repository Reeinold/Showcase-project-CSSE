-- =====================================================================
-- Showcase Project-CSSE — skema lengkap Supabase
-- Jalankan di Supabase Dashboard → SQL Editor (sekali, berurutan),
-- lalu jalankan supabase/seed.sql.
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
  nim           text unique,
  angkatan      int,
  program_study text not null default 'Software Engineering',
  verified_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Kolom lama (versi 001 sebelumnya) dibuang: formulir hanya meminta NIM.
alter table public.profiles drop column if exists umur;
alter table public.profiles drop column if exists semester;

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

-- Pengguna hanya boleh mengubah data profilnya sendiri, bukan role/email.
-- NIM dinormalisasi dan angkatan dihitung otomatis dari dua digit pertama.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  caller_admin boolean;
begin
  caller_admin := coalesce(
    (select role = 'admin' from public.profiles where id = auth.uid()), false);

  if auth.uid() is not null and not caller_admin then
    new.role := old.role;
    new.email := old.email;
    new.verified_at := old.verified_at;
    new.created_at := old.created_at;
  end if;

  if new.nim is not null then
    new.nim := regexp_replace(new.nim, '\D', '', 'g');
    if length(new.nim) >= 2 then
      new.angkatan := left(new.nim, 2)::int;
      if old.nim is distinct from new.nim or old.verified_at is null then
        new.verified_at := coalesce(old.verified_at, now());
      end if;
    else
      new.nim := null;
      new.angkatan := null;
    end if;
  else
    new.angkatan := null;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------
-- projects: pengajuan mahasiswa yang dimoderasi admin
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.profiles (id) on delete cascade,
  name              text not null,
  slug              text not null unique,
  category          text not null check (category in ('Game', 'Website', 'App', 'Other')),
  description       text not null default '',
  tags              text[] not null default '{}',
  team_members      text[] not null default '{}',
  progress_status   text not null default 'In Progress'
                    check (progress_status in ('In Progress', 'Completed')),
  demo_url          text,
  repo_url          text,
  extra_url         text,
  thumbnail_url     text,
  screenshot_urls   jsonb not null default '[]'::jsonb,
  video_url         text,
  video_file_url    text,
  status            text not null default 'Menunggu review'
                    check (status in ('Menunggu review', 'Terbit', 'Perlu revisi')),
  rejection_reason  text,
  published_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint projects_revisi_butuh_alasan check (
    status <> 'Perlu revisi' or (rejection_reason is not null and length(btrim(rejection_reason)) > 0)
  )
);

-- Kolom versi lama yang tidak dipakai lagi.
alter table public.projects drop column if exists preview_stats;
alter table public.projects drop column if exists is_featured;

create index if not exists projects_status_created_idx
  on public.projects (status, created_at desc);
create index if not exists projects_status_published_idx
  on public.projects (status, published_at desc);
create index if not exists projects_owner_idx
  on public.projects (owner_id, created_at desc);
create index if not exists projects_category_idx
  on public.projects (category);

-- ---------------------------------------------------------------------
-- moderation_logs: jejak audit aksi admin (terbit / revisi / hapus)
-- ---------------------------------------------------------------------
create table if not exists public.moderation_logs (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references public.projects (id) on delete set null,
  project_name  text not null,
  action        text not null check (action in ('Terbit', 'Perlu revisi', 'Dihapus')),
  reason        text,
  reviewer_id   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);

create index if not exists moderation_logs_created_idx
  on public.moderation_logs (created_at desc);

-- updated_at otomatis
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch
  before update on public.projects
  for each row execute function public.touch_updated_at();

-- Mahasiswa tidak bisa menerbitkan sendiri atau mengubah kepemilikan.
-- Mengedit project miliknya otomatis mengembalikan status ke Menunggu review.
create or replace function public.guard_project_write()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  caller_admin boolean;
begin
  caller_admin := coalesce(
    (select role = 'admin' from public.profiles where id = auth.uid()), false);

  if auth.uid() is not null and not caller_admin then
    if tg_op = 'INSERT' then
      new.status := 'Menunggu review';
      new.rejection_reason := null;
      new.published_at := null;
    elsif tg_op = 'UPDATE' then
      new.owner_id := old.owner_id;
      new.status := 'Menunggu review';
      new.rejection_reason := null;
      new.published_at := null;
    end if;
  end if;

  if tg_op = 'UPDATE' and new.status = 'Terbit' then
    new.rejection_reason := null;
    new.published_at := coalesce(new.published_at, now());
  end if;

  return new;
end;
$$;

drop trigger if exists projects_guard_insert on public.projects;
create trigger projects_guard_insert
  before insert on public.projects
  for each row execute function public.guard_project_write();

drop trigger if exists projects_guard_update on public.projects;
create trigger projects_guard_update
  before update on public.projects
  for each row execute function public.guard_project_write();

-- Catat setiap perubahan status oleh admin ke audit log.
create or replace function public.log_moderation_change()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is not null and (
    (new.status is distinct from old.status and new.status in ('Terbit', 'Perlu revisi'))
    or (new.status = 'Perlu revisi' and old.status = 'Perlu revisi'
        and new.rejection_reason is distinct from old.rejection_reason)
  ) then
    insert into public.moderation_logs (project_id, project_name, action, reason, reviewer_id)
    values (new.id, new.name, new.status,
            case when new.status = 'Perlu revisi' then new.rejection_reason else null end,
            auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists projects_log_moderation on public.projects;
create trigger projects_log_moderation
  after update on public.projects
  for each row execute function public.log_moderation_change();

create or replace function public.log_project_delete()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is not null then
    insert into public.moderation_logs (project_id, project_name, action, reason, reviewer_id)
    values (null, old.name, 'Dihapus', 'Project dihapus dari showcase', auth.uid());
  end if;
  return old;
end;
$$;

drop trigger if exists projects_log_delete on public.projects;
create trigger projects_log_delete
  after delete on public.projects
  for each row execute function public.log_project_delete();

-- ---------------------------------------------------------------------
-- Storage: gambar & video project — baca publik, tulis pemilik folder
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('project-images', 'project-images', true, 5242880,
   array['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('project-videos', 'project-videos', true, 52428800,
   array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Media project bisa dibaca publik" on storage.objects;
create policy "Media project bisa dibaca publik"
  on storage.objects for select
  using (bucket_id in ('project-images', 'project-videos'));

drop policy if exists "User upload media ke foldernya sendiri" on storage.objects;
create policy "User upload media ke foldernya sendiri"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('project-images', 'project-videos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "User update media miliknya" on storage.objects;
create policy "User update media miliknya"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('project-images', 'project-videos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('project-images', 'project-videos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "User hapus media miliknya" on storage.objects;
create policy "User hapus media miliknya"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('project-images', 'project-videos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles           enable row level security;
alter table public.projects           enable row level security;
alter table public.moderation_logs    enable row level security;

-- Helper SECURITY DEFINER agar policy tidak rekursif membaca profiles.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- profiles: data sensitif hanya pemilik & admin; profil publik lewat view
drop policy if exists "Profil bisa dibaca pemilik & admin" on public.profiles;
create policy "Profil bisa dibaca pemilik & admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists "Profil bisa diubah pemilik" on public.profiles;
create policy "Profil bisa diubah pemilik"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- View publik: hanya kolom aman (tanpa email/NIM).
create or replace view public.public_profiles as
  select id, full_name, avatar_url, program_study, angkatan, role, verified_at, created_at
  from public.profiles;

grant select on public.public_profiles to anon, authenticated;

-- projects
drop policy if exists "Project terbit bisa dibaca semua orang" on public.projects;
create policy "Project terbit bisa dibaca semua orang"
  on public.projects for select
  using (status = 'Terbit');

drop policy if exists "Pemilik & admin bisa membaca semua pengajuannya" on public.projects;
create policy "Pemilik & admin bisa membaca semua pengajuannya"
  on public.projects for select
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Mahasiswa bisa mengirim pengajuan" on public.projects;
create policy "Mahasiswa bisa mengirim pengajuan"
  on public.projects for insert to authenticated
  with check (owner_id = auth.uid() and status = 'Menunggu review');

drop policy if exists "Pemilik bisa mengubah draft-nya, admin bisa semua" on public.projects;
create policy "Pemilik bisa mengubah draft-nya, admin bisa semua"
  on public.projects for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Pemilik & admin bisa menghapus" on public.projects;
create policy "Pemilik & admin bisa menghapus"
  on public.projects for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

-- moderation_logs: hanya admin yang bisa membaca; penulisan lewat trigger.
drop policy if exists "Admin membaca log moderasi" on public.moderation_logs;
create policy "Admin membaca log moderasi"
  on public.moderation_logs for select
  using (public.is_admin());
