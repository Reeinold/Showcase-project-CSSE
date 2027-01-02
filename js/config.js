/* Konfigurasi aplikasi Showcase Project-CSSE.
   anon/publishable key aman ditaruh di frontend karena Row Level Security aktif.
   JANGAN pernah menaruh service_role key di file ini. */
window.CSSE_CONFIG = {
  // Supabase project khusus Showcase Project-CSSE (region ap-southeast-1).
  supabaseUrl: "https://pcvmohsiaperashyzlvb.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBjdm1vaHNpYXBlcmFzaHl6bHZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg4ODE0MTYsImV4cCI6MjExNDQ1NzQxNn0.Xn4cBLJ-uB8shgSNYBByJB85bwdj2TOAOiPUmqUnexQ",

  // Tampilkan kotak akun test di halaman Masuk. Akun test adalah user
  // Supabase Auth sungguhan (dibuat oleh supabase/seed.sql).
  demoAccountsEnabled: true,

  // Aktifkan setelah Google provider + Client ID/Secret diisi di Supabase Auth.
  googleAuthEnabled: false,
};
