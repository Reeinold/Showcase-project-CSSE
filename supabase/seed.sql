-- =====================================================================
-- Showcase Project-CSSE — data contoh (seed)
-- Prasyarat: 001_init.sql sudah dijalankan DAN user auth berikut sudah
-- dibuat lewat Supabase Dashboard → Authentication → Users → Add user
-- (atau sign-up pertama dari website):
--   admin@showcase.ac.id  (centang "Auto Confirm User")
--   demo@showcase.ac.id   (centang "Auto Confirm User")
-- Setelah itu jalankan file ini di SQL Editor.
-- =====================================================================

-- Jadikan akun admin benar-benar admin (role TIDAK bisa diset dari frontend).
update public.profiles
set role = 'admin', full_name = 'Admin Showcase'
where email = 'admin@showcase.ac.id';

-- Lengkapi profil demo (Nadia Putri, sesuai data di Figma).
update public.profiles
set full_name = 'Nadia Putri', nim = '2701234567', umur = 18,
    angkatan = 27, semester = 5, verified_at = now()
where email = 'demo@showcase.ac.id';

-- Tiga project contoh yang sama dengan dummy frontend saat ini.
insert into public.projects
  (owner_id, name, slug, category, description, tags, preview_stats, is_featured, status, published_at)
select p.id, v.name, v.slug, v.category, v.description, v.tags, v.preview_stats, v.is_featured, v.status, v.published_at
from public.profiles p
join (
  values
    ('CampusLoop', 'campusloop', 'Web App',
     'Reservasi ruang belajar kampus tanpa antre.',
     array['Web App','React','Supabase'],
     '[{"label":"Ruang A","value":"Tersedia"},{"label":"Ruang B","value":"Terisi"}]'::jsonb,
     true, 'Terbit', timestamptz '2027-11-18 09:00:00+07'),
    ('RuangAkses', 'ruangakses', 'Mobile',
     'Panduan rute dan fasilitas kampus yang aksesibel.',
     array['Mobile'],
     '[{"label":"Rute A","value":"Akses lift"},{"label":"Rute B","value":"Akses ramp"}]'::jsonb,
     false, 'Terbit', timestamptz '2027-11-18 09:00:00+07'),
    ('DataKantin', 'datakantin', 'Data',
     'Dashboard untuk memantau sisa makanan kantin.',
     array['Data'],
     '[{"label":"Hari ini","value":"12 kg"},{"label":"Minggu ini","value":"71 kg"}]'::jsonb,
     false, 'Terbit', timestamptz '2027-11-18 09:00:00+07'),
    ('LabSlot', 'labslot', 'Web App',
     'Reservasi sesi praktikum laboratorium kampus.',
     array['Web App'],
     '[]'::jsonb,
     false, 'Menunggu review', null),
    ('StudioMap', 'studiomap', 'Mobile',
     'Peta ruang studio dan akses fasilitas kampus.',
     array['Mobile'],
     '[]'::jsonb,
     false, 'Perlu revisi', null)
) as v(name, slug, category, description, tags, preview_stats, is_featured, status, published_at)
  on true
where p.email = 'demo@showcase.ac.id'
on conflict (slug) do nothing;
