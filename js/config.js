/* Konfigurasi aplikasi — diisi teman backend saat Supabase dibuat.
   Panduan lengkap: docs/AUTH-SUPABASE.md
   CATATAN: anon key aman ditaruh di frontend KARENA Row Level Security aktif.
   JANGAN pernah menaruh service_role key di file ini. */
window.CSSE_CONFIG = {
  // Dari Supabase Dashboard → Settings → API. Kosong = mode lokal/demo saja.
  supabaseUrl: "",
  supabaseAnonKey: "",

  // Akun demo lokal (admin@ / demo@ showcase.ac.id) hanya untuk test sebelum
  // Supabase aktif. Set false setelah migrasi Supabase selesai dijalankan.
  demoAccountsEnabled: true,
};
