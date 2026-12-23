/* Autentikasi Showcase Project-CSSE
   Dua mode:
   1. Lokal/demo (default, sebelum Supabase dibuat teman):
      akun admin & demo terverifikasi dari hash SHA-256 di bawah,
      akun hasil registrasi disimpan di localStorage (csse-local-users).
   2. Supabase (setelah js/config.js diisi):
      email/password + Google OAuth lewat supabase-js, peran dibaca dari
      tabel `profiles` (lihat supabase/migrations/001_init.sql).
   Sesi tersimpan di localStorage `csse-session` untuk kedua mode. */
"use strict";

(function () {
  const CFG = window.CSSE_CONFIG || {};
  const SESSION_KEY = "csse-session";
  const USERS_KEY = "csse-local-users";
  const supabaseConfigured = Boolean(CFG.supabaseUrl && CFG.supabaseAnonKey);

  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }

  /* passwordHash = SHA-256(plaintext). Plaintext HANYA muncul di kotak
     "Akun test" pada halaman login & docs/AUTH-SUPABASE.md (mode demo). */
  const SEEDED_ACCOUNTS = CFG.demoAccountsEnabled === false ? [] : [
    { email: "admin@showcase.ac.id", name: "Admin Showcase", role: "admin", roleLabel: "Moderator",
      passwordHash: "039b017203f610c9952f09b6bb4da5ea3f43601c417b9985ca5dd77de8524d3f" /* Admin#CSSE26 */ },
    { email: "demo@showcase.ac.id", name: "Nadia Putri", role: "mahasiswa", roleLabel: "Mahasiswa",
      passwordHash: "d9c43eda457b3101f1d467b27f7d02a12808be2fcd19553c14b8e411d97b6371" /* Demo#CSSE26 */ },
  ];

  const normalizeEmail = e => String(e || "").trim().toLowerCase();

  function loadLocalUsers() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch (e) { return []; }
  }
  function saveLocalUsers(users) {
    try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch (e) {}
  }
  function findLocalUser(email) {
    email = normalizeEmail(email);
    return SEEDED_ACCOUNTS.find(u => u.email === email) || loadLocalUsers().find(u => u.email === email) || null;
  }

  function saveSession(user) {
    const session = { email: user.email, name: user.name, role: user.role, roleLabel: user.roleLabel,
      provider: user.provider || "local", avatarUrl: user.avatarUrl || "", at: Date.now() };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {}
    return session;
  }
  function restoreSession() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY));
      if (!s || !s.email) return null;
      /* Sesi demo dari akun yang sudah dimatikan (demoAccountsEnabled:false)
         tidak lagi dianggap masuk kecuali berasal dari Supabase/Google. */
      if (s.provider === "local" && CFG.demoAccountsEnabled === false) return null;
      return s;
    } catch (e) { return null; }
  }
  function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} }

  async function verifyLocal(email, password) {
    if (!window.isSecureContext || !crypto?.subtle) {
      return { ok: false, error: "Login demo butuh konteks aman — buka lewat http://localhost atau https." };
    }
    const user = findLocalUser(email);
    if (!user) return { ok: false, error: "Akun tidak ditemukan. Daftar dulu atau pakai akun demo di bawah." };
    const hash = await sha256(password);
    if (hash !== user.passwordHash) return { ok: false, error: "Kata sandi salah." };
    const sessionUser = { email: user.email, name: user.name, role: user.role, roleLabel: user.roleLabel, provider: "local" };
    return { ok: true, user: saveSession(sessionUser) };
  }

  async function registerLocal(name, email, password) {
    email = normalizeEmail(email);
    if (findLocalUser(email)) return { ok: false, error: "Email sudah terdaftar. Silakan masuk." };
    const users = loadLocalUsers();
    users.push({ email, name, role: "mahasiswa", roleLabel: "Mahasiswa", passwordHash: await sha256(password) });
    saveLocalUsers(users);
    return { ok: true };
  }

  /* ---------- Supabase (email/password + Google OAuth) ---------- */
  let supabaseClient = null;
  function getSupabase() {
    if (!supabaseConfigured || !window.supabase) return null;
    if (!supabaseClient) {
      supabaseClient = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
    }
    return supabaseClient;
  }

  async function signInWithGoogle() {
    const sb = getSupabase();
    if (!sb) {
      return { ok: false, notConfigured: true,
        error: "Login Google belum aktif: isi supabaseUrl & supabaseAnonKey di js/config.js dan aktifkan provider Google di Supabase Auth (panduan: docs/AUTH-SUPABASE.md)." };
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + window.location.pathname },
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  }

  async function signInWithSupabase(email, password) {
    const sb = getSupabase();
    if (!sb) return null; // pemanggil fallback ke mode lokal
    const { data, error } = await sb.auth.signInWithPassword({ email: normalizeEmail(email), password });
    if (error) return { ok: false, error: error.message };
    const user = await resolveSupabaseUser(sb, data.user);
    return { ok: true, user: saveSession(user) };
  }

  /* Peran selalu dari tabel profiles.role — bukan dari email/metadata klien. */
  async function resolveSupabaseUser(sb, authUser) {
    const meta = authUser.user_metadata || {};
    let profile = null;
    const { data } = await sb.from("profiles").select("full_name, role, avatar_url").eq("id", authUser.id).single();
    profile = data;
    const role = profile?.role === "admin" ? "admin" : "mahasiswa";
    return {
      email: authUser.email,
      name: profile?.full_name || meta.full_name || meta.name || authUser.email,
      role, roleLabel: role === "admin" ? "Moderator" : "Mahasiswa",
      provider: (authUser.app_metadata?.provider) || "email",
      avatarUrl: profile?.avatar_url || meta.avatar_url || "",
    };
  }

  function onSupabaseSession(callback) {
    const sb = getSupabase();
    if (!sb) return;
    sb.auth.onAuthStateChange(async (_event, session) => {
      if (!session?.user) return;
      const user = saveSession(await resolveSupabaseUser(sb, session.user));
      callback(user);
    });
  }

  async function signOut() {
    clearSession();
    const sb = getSupabase();
    if (sb) { try { await sb.auth.signOut(); } catch (e) {} }
  }

  window.CSSEAuth = {
    seededAccounts: SEEDED_ACCOUNTS,
    supabaseConfigured,
    sha256, verifyLocal, registerLocal, signInWithGoogle, signInWithSupabase,
    onSupabaseSession, restoreSession, signOut,
  };
})();
