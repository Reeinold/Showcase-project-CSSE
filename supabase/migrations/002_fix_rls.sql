-- Perbaikan RLS rekursif untuk database yang sudah menjalankan versi 001 lama.
-- Aman dijalankan ulang; 001 terbaru sudah memuat definisi ini.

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

drop policy if exists "Profil bisa dibaca pemilik & admin" on public.profiles;
create policy "Profil bisa dibaca pemilik & admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists "Pemilik & admin bisa membaca semua pengajuannya" on public.projects;
create policy "Pemilik & admin bisa membaca semua pengajuannya"
  on public.projects for select
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Pemilik bisa mengubah draft-nya, admin bisa semua" on public.projects;
create policy "Pemilik bisa mengubah draft-nya, admin bisa semua"
  on public.projects for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Pemilik & admin bisa menghapus" on public.projects;
create policy "Pemilik & admin bisa menghapus"
  on public.projects for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Admin membaca log moderasi" on public.moderation_logs;
create policy "Admin membaca log moderasi"
  on public.moderation_logs for select
  using (public.is_admin());

-- Catat perubahan status maupun perubahan alasan revisi oleh admin.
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

-- Pastikan pengguna tidak bisa mengubah role/email lewat API.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  caller_admin boolean;
begin
  caller_admin := public.is_admin();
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
