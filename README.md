# Showcase Project — CSSE

Website showcase project mahasiswa **School of Computer Science Software Engineering**
(BINUS University). HTML/CSS/JS vanilla dengan backend **Supabase** (Auth, Postgres,
Storage, RLS), routing hash, dan tema terang/gelap mengikuti `prefers-color-scheme`.

## Menjalankan lokal

```bash
python3 -m http.server 8765   # lalu buka http://localhost:8765
```

## Akun test (Supabase Auth)

| Peran | Email | Kata sandi |
|---|---|---|
| Admin / Moderator | `admin@showcase.ac.id` | `Admin#CSSE26` |
| Mahasiswa demo (Nadia Putri) | `demo@showcase.ac.id` | `Demo#CSSE26` |

Akun contoh lain: `rafi@`, `maya@`, `bima@`, `sinta@showcase.ac.id` (sandi `Demo#CSSE26`).
Kotak *Akun test* di halaman Masuk tersedia selama `demoAccountsEnabled: true` di
`js/config.js`.

## Fitur utama

- Galeri publik dengan filter kategori Game / Website / App / Other dan status
  pengerjaan In Progress / Completed.
- Routing nyata: `#/projects/:slug`, `#/users/:id`, `#/profile`, `#/submit`,
  `#/submit/:id`, `#/my-projects`, `#/admin`, `#/login`, `#/register`, `#/verify`.
  `404.html` menangani deep link di GitHub Pages.
- Registrasi + verifikasi NIM (angkatan otomatis dari dua digit pertama NIM),
  profil mahasiswa editable.
- Submit/edit project: upload thumbnail, upload screenshot, video YouTube atau
  upload video langsung, tech tag bebas, anggota tim, status pengerjaan,
  live preview, dan alur revisi.
- Kartu di halaman explore menampilkan nama pembuat + jumlah anggota tim lain
  (mis. `Sinta Lestari +2`).
- Admin: klik project di dashboard untuk membuka halaman detail publiknya;
  dari detail tersedia tombol setujui, minta revisi (dialog alasan wajib),
  hapus, dan audit log moderasi permanen.
- Responsif: menu hamburger di mobile, tabel berubah menjadi kartu, footer tanpa
  ornamen yang menutupi teks, target sentuh ≥44px, skip link, dan focus ring.

## Backend & konfigurasi

Project Supabase sudah terhubung lewat `js/config.js`. Skema lengkap ada di
`supabase/migrations/001_init.sql` (+ `002_fix_rls.sql`, `003_remove_drive.sql`), data contoh di
`supabase/seed.sql`. Panduan lengkap: [`docs/AUTH-SUPABASE.md`](docs/AUTH-SUPABASE.md).

## Struktur

```
index.html            semua view SPA
404.html              fallback deep link GitHub Pages → hash route
css/style.css         token warna + layout responsif
js/config.js          URL + anon key Supabase
js/auth.js            Supabase Auth (login, daftar, reset, profil)
js/app.js             router, data project, upload, moderasi, profil
assets/figma/         aset dari Figma (logo BINUS, ikon, ornamen)
assets/seed/          thumbnail, screenshot, dan video demo seed (file lokal)
demos/                halaman demo lokal untuk 9 project seed
supabase/             migrasi + seed SQL
docs/                 panduan backend
```
