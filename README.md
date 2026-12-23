# Showcase Project — CSSE

Website showcase project mahasiswa **School of Computer Science Software Engineering**
(BINUS University), dibuat dari prototype Figma *Prototype Showcase CSSE* dengan
HTML/CSS/JS vanilla. Tema terang/gelap mengikuti `prefers-color-scheme` dan tersimpan
di `localStorage`.

## Menjalankan lokal

```bash
python3 -m http.server 8765   # lalu buka http://localhost:8765
```

Login demo lokal perlu dibuka lewat `localhost`/https (bukan `file://`).

## Akun test (mode demo lokal)

| Peran | Email | Kata sandi |
|---|---|---|
| Admin / Moderator | `admin@showcase.ac.id` | `Admin#CSSE26` |
| Mahasiswa demo (Nadia Putri) | `demo@showcase.ac.id` | `Demo#CSSE26` |

Keduanya juga tersedia sebagai tombol sekali-klik di kotak *Akun test* halaman login.
Ini akun demo untuk pengujian — nonaktifkan dengan `demoAccountsEnabled: false`
di `js/config.js` setelah database Supabase aktif.

## Login Google & Supabase

Tombol *Masuk dengan Google* sudah terhubung ke Supabase Auth (OAuth) di `js/auth.js`.
Tinggal: buat project Supabase, jalankan `supabase/migrations/001_init.sql` lalu
`supabase/seed.sql`, aktifkan provider Google, dan isi `js/config.js`.
Panduan lengkap: [`docs/AUTH-SUPABASE.md`](docs/AUTH-SUPABASE.md).

## Struktur

```
index.html            semua view (publik, login, registrasi, verifikasi, submit,
                      dashboard mahasiswa, dashboard admin + moderasi)
css/style.css         token warna terang/gelap dari Figma + layout responsif
js/config.js          konfigurasi Supabase (diisi backend nanti)
js/auth.js            login lokal/demo + Supabase email & Google OAuth
js/app.js             SPA, filter galeri, tema, moderasi (data dummy)
assets/figma/         aset dari Figma (logo BINUS, ikon bulan, ornamen)
supabase/             skema database + seed
docs/                 panduan AUTH-SUPABASE.md
```
