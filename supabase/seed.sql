-- =====================================================================
-- Showcase Project-CSSE — akun test + data contoh (seed)
-- Prasyarat: 001_init.sql sudah dijalankan.
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor.
-- =====================================================================

-- Akun auth nyata (email terkonfirmasi) + profil otomatis via trigger.
do $$
declare
  v record;
  v_id uuid;
begin
  for v in
    select * from (values
      ('admin@showcase.ac.id', 'Admin Showcase',       'admin',     'Admin#CSSE26'),
      ('demo@showcase.ac.id',  'Nadia Putri',          'mahasiswa', 'Demo#CSSE26'),
      ('rafi@showcase.ac.id',  'Rafi Mahendra',        'mahasiswa', 'Demo#CSSE26'),
      ('maya@showcase.ac.id',  'Maya Pratama',         'mahasiswa', 'Demo#CSSE26'),
      ('bima@showcase.ac.id',  'Bima Saputra',         'mahasiswa', 'Demo#CSSE26'),
      ('sinta@showcase.ac.id', 'Sinta Lestari',        'mahasiswa', 'Demo#CSSE26')
    ) as t(email, full_name, role, password)
  loop
    select id into v_id from auth.users where email = v.email limit 1;
    if v_id is null then
      v_id := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, recovery_token,
        email_change_token_new, email_change
      ) values (
        '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
        v.email, crypt(v.password, gen_salt('bf')),
        now(),
        jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
        jsonb_build_object('full_name', v.full_name),
        now(), now(), '', '', '', ''
      );
      insert into auth.identities (
        id, user_id, identity_data, provider, provider_id,
        last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), v_id,
        jsonb_build_object('sub', v_id::text, 'email', v.email, 'email_verified', true),
        'email', v_id::text, now(), now(), now()
      );
    else
      update auth.users
      set encrypted_password = crypt(v.password, gen_salt('bf')),
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
            || jsonb_build_object('full_name', v.full_name),
          updated_at = now()
      where id = v_id;
    end if;

    insert into public.profiles (id, email, full_name, role)
    values (v_id, v.email, v.full_name, v.role)
    on conflict (id) do update
      set full_name = excluded.full_name,
          role = excluded.role;
  end loop;
end $$;

-- Lengkapi profil mahasiswa (NIM & angkatan).
update public.profiles set nim = '2701234567', program_study = 'Software Engineering'
  where email = 'demo@showcase.ac.id';
update public.profiles set nim = '2601112233', program_study = 'Software Engineering'
  where email = 'rafi@showcase.ac.id';
update public.profiles set nim = '2501223344', program_study = 'Computer Science'
  where email = 'maya@showcase.ac.id';
update public.profiles set nim = '2701556677', program_study = 'Software Engineering'
  where email = 'bima@showcase.ac.id';
update public.profiles set nim = '2601998877', program_study = 'Cyber Security'
  where email = 'sinta@showcase.ac.id';

-- Project contoh: kategori beragam, penulis tersebar, ada In Progress &
-- pengajuan yang perlu revisi. Semua tautan demo/video/gambar adalah file
-- lokal yang benar-benar ada di repo (bukan URL contoh .example).
insert into public.projects (
  owner_id, name, slug, category, description, tags, team_members,
  progress_status, demo_url, repo_url, extra_url,
  thumbnail_url, screenshot_urls, video_url, video_file_url,
  status, rejection_reason, published_at, created_at
)
select
  p.id, v.name, v.slug, v.category, v.description, v.tags, v.team_members,
  v.progress_status, v.demo_url, v.repo_url, v.extra_url,
  v.thumbnail_url, v.screenshot_urls::jsonb, v.video_url, v.video_file_url,
  v.status, v.rejection_reason, v.published_at, v.created_at
from public.profiles p
join (
  values
    ('demo@showcase.ac.id', 'CampusLoop', 'campusloop', 'Website',
     'Aplikasi reservasi ruang belajar kampus yang menampilkan ketersediaan ruang secara real-time dan menghilangkan antrean manual.',
     array['React', 'Supabase', 'TypeScript', 'Tailwind CSS'],
     array['Nadia Putri', 'Kevin Wijaya'],
     'Completed', 'demos/campusloop.html',
     'https://github.com/Reeinold/Showcase-project-CSSE', null,
     'assets/seed/campusloop.png',
     '["assets/seed/campusloop-1.png","assets/seed/campusloop-2.png"]',
     null, 'assets/seed/campusloop-demo.mp4',
     'Terbit', null, now() - interval '12 days', now() - interval '14 days'),

    ('rafi@showcase.ac.id', 'RuangAkses', 'ruangakses', 'App',
     'Panduan rute dan fasilitas kampus yang aksesibel untuk pengguna kursi roda, dengan penanda lift, ramp, dan pintu otomatis.',
     array['Flutter', 'Dart', 'Google Maps API'],
     array['Rafi Mahendra', 'Dewi Anggraini'],
     'Completed', 'demos/ruangakses.html', null, null,
     'assets/seed/ruangakses.png',
     '["assets/seed/ruangakses-1.png","assets/seed/ruangakses-2.png"]',
     null, 'assets/seed/ruangakses-demo.mp4',
     'Terbit', null, now() - interval '9 days', now() - interval '11 days'),

    ('maya@showcase.ac.id', 'DataKantin', 'datakantin', 'Other',
     'Dashboard analitik sisa makanan kantin kampus yang membantu pengelola menentukan porsi produksi harian.',
     array['Python', 'Pandas', 'Streamlit', 'PostgreSQL'],
     array['Maya Pratama', 'Fajar Nugroho'],
     'Completed', 'demos/datakantin.html', null, null,
     'assets/seed/datakantin.png',
     '["assets/seed/datakantin-1.png","assets/seed/datakantin-2.png"]',
     null, 'assets/seed/datakantin-demo.mp4',
     'Terbit', null, now() - interval '7 days', now() - interval '9 days'),

    ('bima@showcase.ac.id', 'LostInCampus', 'lostincampus', 'Game',
     'Game edukasi 2D menjelajahi gedung kampus BINUS sambil menyelesaikan teka-teki mata kuliah dasar.',
     array['Godot', 'GDScript', 'Aseprite'],
     array['Bima Saputra', 'Yoga Pratama'],
     'Completed', 'demos/lostincampus.html', null, null,
     'assets/seed/lostincampus.png',
     '["assets/seed/lostincampus-1.png","assets/seed/lostincampus-2.png"]',
     null, 'assets/seed/lostincampus-demo.mp4',
     'Terbit', null, now() - interval '5 days', now() - interval '7 days'),

    ('maya@showcase.ac.id', 'TaniPintar', 'tanipintar', 'Game',
     'Simulasi pertanian edukatif dengan sistem cuaca dinamis dan misi keberlanjutan pangan.',
     array['Unity', 'C#', 'Blender'],
     array['Maya Pratama', 'Rizky Hidayat', 'Nadia Putri'],
     'In Progress', 'demos/tanipintar.html', null, null,
     'assets/seed/tanipintar.png',
     '["assets/seed/tanipintar-1.png","assets/seed/tanipintar-2.png"]',
     null, 'assets/seed/tanipintar-demo.mp4',
     'Terbit', null, now() - interval '3 days', now() - interval '5 days'),

    ('rafi@showcase.ac.id', 'JejakKarbon', 'jejakkarbon', 'Website',
     'Kalkulator jejak karbon harian untuk mahasiswa dengan tantangan mingguan dan laporan pengurangan emisi.',
     array['Next.js', 'Chart.js', 'Vercel'],
     array['Rafi Mahendra', 'Sinta Lestari'],
     'In Progress', 'demos/jejakkarbon.html', null, null,
     'assets/seed/jejakkarbon.png',
     '["assets/seed/jejakkarbon-1.png","assets/seed/jejakkarbon-2.png"]',
     null, 'assets/seed/jejakkarbon-demo.mp4',
     'Terbit', null, now() - interval '2 days', now() - interval '4 days'),

    ('sinta@showcase.ac.id', 'EduQuest', 'eduquest', 'Game',
     'Platform kuis interaktif berbasis gamifikasi untuk persiapan ujian akhir mata kuliah algoritma.',
     array['Phaser', 'JavaScript', 'Firebase'],
     array['Sinta Lestari', 'Bima Saputra', 'Rafi Mahendra'],
     'Completed', 'demos/eduquest.html', null, null,
     'assets/seed/eduquest.png',
     '["assets/seed/eduquest-1.png","assets/seed/eduquest-2.png"]',
     null, 'assets/seed/eduquest-demo.mp4',
     'Terbit', null, now() - interval '1 day', now() - interval '3 days'),

    ('demo@showcase.ac.id', 'LabSlot', 'labslot', 'Website',
     'Reservasi sesi praktikum laboratorium kampus dengan persetujuan asisten dosen.',
     array['Vue', 'Express', 'MySQL'],
     array['Nadia Putri'],
     'In Progress', 'demos/labslot.html', null, null,
     'assets/seed/labslot.png',
     '["assets/seed/labslot-1.png"]',
     null, null,
     'Menunggu review', null, null, now() - interval '6 hours'),

    ('demo@showcase.ac.id', 'StudioMap', 'studiomap', 'App',
     'Peta ruang studio dan akses fasilitas kampus untuk mahasiswa desain.',
     array['React Native', 'Expo', 'Mapbox'],
     array['Nadia Putri', 'Fajar Nugroho'],
     'Completed', 'demos/studiomap.html', null, null,
     'assets/seed/studiomap.png',
     '["assets/seed/studiomap-1.png"]',
     null, 'assets/seed/studiomap-demo.mp4',
     'Perlu revisi',
     'Thumbnail belum menampilkan antarmuka aplikasi dan tautan demo belum bisa diakses reviewer. Perbaiki keduanya lalu kirim ulang.',
     null, now() - interval '1 day')
) as v(
  owner_email, name, slug, category, description, tags, team_members,
  progress_status, demo_url, repo_url, extra_url,
  thumbnail_url, screenshot_urls, video_url, video_file_url,
  status, rejection_reason, published_at, created_at
) on p.email = v.owner_email
on conflict (slug) do update set
  owner_id = excluded.owner_id,
  name = excluded.name,
  category = excluded.category,
  description = excluded.description,
  tags = excluded.tags,
  team_members = excluded.team_members,
  progress_status = excluded.progress_status,
  demo_url = excluded.demo_url,
  repo_url = excluded.repo_url,
  extra_url = excluded.extra_url,
  thumbnail_url = excluded.thumbnail_url,
  screenshot_urls = excluded.screenshot_urls,
  video_url = excluded.video_url,
  video_file_url = excluded.video_file_url,
  status = excluded.status,
  rejection_reason = excluded.rejection_reason,
  published_at = excluded.published_at,
  created_at = excluded.created_at;

-- Contoh log audit awal untuk project yang sudah dimoderasi.
insert into public.moderation_logs (project_id, project_name, action, reason, reviewer_id)
select pr.id, pr.name, 'Terbit', null, admin.id
from public.projects pr
cross join (select id from public.profiles where email = 'admin@showcase.ac.id') admin
where pr.slug in ('campusloop', 'ruangakses', 'datakantin', 'lostincampus', 'tanipintar', 'jejakkarbon', 'eduquest')
  and not exists (select 1 from public.moderation_logs ml where ml.project_id = pr.id);

insert into public.moderation_logs (project_id, project_name, action, reason, reviewer_id)
select pr.id, pr.name, 'Perlu revisi', pr.rejection_reason, admin.id
from public.projects pr
cross join (select id from public.profiles where email = 'admin@showcase.ac.id') admin
where pr.slug = 'studiomap'
  and not exists (select 1 from public.moderation_logs ml where ml.project_id = pr.id);
