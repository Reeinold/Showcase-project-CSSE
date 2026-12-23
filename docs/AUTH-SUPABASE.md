# Login Google + Database Supabase — panduan teman backend

Status saat ini: frontend **sudah terhubung sebagian** — tombol *Masuk dengan Google*,
login email/password, sesi, dan pembacaan role dari tabel `profiles` sudah dikodekan
(`js/auth.js`). Yang belum ada adalah **project Supabase-nya** (belum dibuat) dan
pengisian `js/config.js`. Urutan pengerjaannya:

## 1. Buat project & jalankan skema
1. Buat project di [supabase.com](https://supabase.com), catat **Project URL** dan **anon key**
   (Settings → API).
2. SQL Editor → jalankan seluruh `supabase/migrations/001_init.sql`
   (tabel `profiles`, `projects`, `moderation_reviews`, RLS, trigger profil otomatis).
3. Authentication → Users → Add user (centang *Auto Confirm User*):
   - `admin@showcase.ac.id` — kata sandi bebas, nanti dijadikan admin (langkah 4)
   - `demo@showcase.ac.id` — akun mahasiswa test
4. SQL Editor → jalankan `supabase/seed.sql` (mengangkat admin + mengisi 3 project contoh).
   Admin **wajib** lewat SQL ini (`update profiles set role='admin' …`) supaya tidak bisa
   dieskalasi dari frontend.

## 2. Aktifkan Login Google (Supabase OAuth)
1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → buat
   **OAuth client ID (Web application)**. Authorized redirect URI:
   `https://<PROJECT_REF>.supabase.co/auth/v1/callback`
2. Supabase Dashboard → Authentication → Providers → **Google**: aktifkan, isi
   *Client ID* dan *Client Secret* dari langkah 1, simpan.
3. Authentication → URL Configuration → Redirect URLs tambahkan:
   - `http://localhost:8765/**` (dev lokal; sesuaikan port server kamu)
   - URL domain production kamu, mis. `https://showcase.example/**`

## 3. Isi konfigurasi frontend
Di `js/config.js`:

```js
window.CSSE_CONFIG = {
  supabaseUrl: "https://<PROJECT_REF>.supabase.co",
  supabaseAnonKey: "<anon public key>",   // aman di frontend karena RLS aktif
  demoAccountsEnabled: false,             // matikan akun demo lokal setelah migrasi
};
```

**Jangan pernah** menaruh `service_role` key di frontend — key itu hanya untuk
server/script backend terpisah.

## 4. Mode lokal/demo (berjalan sekarang, sebelum Supabase ada)
Selama `supabaseUrl` kosong, website memakai akun test lokal agar bisa dites:

| Peran | Email | Kata sandi | Masuk ke |
|---|---|---|---|
| Admin (Moderator) | `admin@showcase.ac.id` | `Admin#CSSE26` | Dashboard admin |
| Mahasiswa demo (Nadia Putri) | `demo@showcase.ac.id` | `Demo#CSSE26` | Project saya |

Kotak **Akun test** di halaman login punya tombol sekali-klik untuk keduanya.
Registrasi dari form juga membuat akun lokal (tersimpan sebagai hash SHA-256 di
`localStorage`, bukan database asli) dan langsung bisa dipakai latihan sampai
langkah 1–3 selesai. Setelah migrasi Supabase, set `demoAccountsEnabled: false`
agar akun demo lokal tidak bisa dipakai lagi.

## 5. Yang perlu disambungkan backend setelah database hidup
- Ganti `PROJECTS` & `SUBMISSIONS` dummy di `js/app.js` dengan query
  `supabase.from('projects').select(...)` (filter `status='Terbit'` untuk galeri publik).
- Submit project → `insert` ke `projects` (RLS sudah mengunci status awal
  `Menunggu review`); aksi admin → `update status` + catat `moderation_reviews`.
- Halaman verifikasi → `update profiles` (`nim, umur, angkatan, semester, verified_at`).
- Upload gambar → bucket `project-images` (sudah dibuat di migrasi).

Login Google yang berhasil akan mengembalikan user dengan `provider: "google"`,
avatar dari profil Google, dan role dari `profiles.role` — alur ini sudah ditangani
`onAuthStateChange` di `js/auth.js`, tidak perlu kode tambahan di halaman.
