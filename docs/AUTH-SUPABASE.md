# Backend Supabase — Showcase Project CSSE

Status: **aktif**. Aplikasi memakai Supabase Auth, Postgres (RLS), dan Storage.
Konfigurasi ada di `js/config.js` (hanya anon/publishable key — aman di frontend).

## Yang sudah terpasang

- **Auth**: email/password lewat Supabase Auth, sesi dikelola supabase-js.
  Google OAuth siap dipakai; aktifkan provider lalu set `googleAuthEnabled: true`
  di `js/config.js`.
- **Postgres**: tabel `profiles`, `projects`, `moderation_logs`, view
  `public_profiles`, trigger otomatis (profil baru, guard role/status, audit log).
- **Storage**: bucket publik `project-images` (maks 5 MB) dan `project-videos`
  (maks 50 MB), tulis hanya ke folder `auth.uid()` masing-masing user.
- **RLS**: pemilik + admin saja yang bisa baca data non-terbit; publik hanya
  membaca project berstatus `Terbit` dan kolom aman di `public_profiles`.
- **Routing**: hash router (`#/projects/:slug`, `#/my-projects`, `#/admin`, dll.)
  sehingga refresh, tombol Back, dan deep link berfungsi. `404.html` mengubah
  path GitHub Pages menjadi hash route.

## Menjalankan dari nol

1. Buat project Supabase (disarankan region `ap-southeast-1`).
2. Jalankan `supabase/migrations/001_init.sql`, lalu `002_fix_rls.sql` dan
   `003_remove_drive.sql` (idempoten), lalu `supabase/seed.sql` di SQL Editor.
3. Isi `supabaseUrl` dan `supabaseAnonKey` di `js/config.js` (Settings → API).
4. Opsional Google login: buat OAuth Client di Google Cloud Console dengan
   redirect URI `https://<PROJECT_REF>.supabase.co/auth/v1/callback`, aktifkan
   provider Google di Supabase Auth, tambahkan URL situs ke Redirect URLs, lalu
   set `googleAuthEnabled: true`.

## Akun test (dibuat oleh seed)

| Peran | Email | Kata sandi |
|---|---|---|
| Admin / Moderator | `admin@showcase.ac.id` | `Admin#CSSE26` |
| Mahasiswa demo (Nadia Putri) | `demo@showcase.ac.id` | `Demo#CSSE26` |
| Mahasiswa contoh lain | `rafi@`, `maya@`, `bima@`, `sinta@showcase.ac.id` | `Demo#CSSE26` |

Semua akun adalah user Supabase Auth sungguhan dengan email terkonfirmasi.
Registrasi baru lewat form memakai `supabase.auth.signUp`; bila konfirmasi email
aktif, pengguna diminta cek inbox sebelum masuk. Lupa kata sandi memakai
`resetPasswordForEmail` (email dikirim oleh Supabase).

## Aturan bisnis penting

- Mahasiswa tidak bisa menerbitkan project sendiri; trigger `guard_project_write`
  memaksa status `Menunggu review` saat insert/edit dan mengosongkan kepemilikan.
- Edit project oleh pemilik otomatis mengembalikan status ke `Menunggu review`.
- Admin meminta revisi dari halaman detail project lewat dialog alasan wajib;
  alasannya tampil di Project saya dan halaman detail pemilik.
- Media project hanya lewat Supabase Storage (thumbnail, screenshot, video
  langsung) atau tautan YouTube untuk video. Tidak ada dukungan Google Drive.
- Setiap perubahan status oleh admin (Terbit / Perlu revisi) dan penghapusan
  project tercatat di `moderation_logs` lewat trigger.
- Kolom `is_featured` sudah dihapus; tidak ada badge "Unggulan".
