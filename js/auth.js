/* Autentikasi Showcase Project-CSSE — Supabase Auth.
   Semua akun, sesi, dan profil memakai Supabase (email/password + opsional Google).
   Tidak ada akun lokal/localStorage. */
"use strict";

(function () {
  const CFG = window.CSSE_CONFIG || {};
  const configured = Boolean(CFG.supabaseUrl && CFG.supabaseAnonKey);
  let client = null;

  function baseUrl() {
    return window.location.origin + window.location.pathname.replace(/[^/]*$/, "");
  }

  function getClient() {
    if (!configured || !window.supabase) return null;
    if (!client) {
      client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    }
    return client;
  }

  function translateAuthError(message) {
    const m = String(message || "");
    if (/invalid login credentials/i.test(m)) return "Email atau kata sandi salah.";
    if (/email not confirmed/i.test(m)) return "Email belum dikonfirmasi. Cek inbox email kampus lalu klik tautan verifikasi.";
    if (/user already registered/i.test(m)) return "Email sudah terdaftar. Silakan masuk.";
    if (/password should be at least/i.test(m)) return "Kata sandi minimal 6 karakter.";
    if (/rate limit|too many requests/i.test(m)) return "Terlalu banyak percobaan. Coba lagi beberapa saat.";
    if (/provider is not enabled/i.test(m)) return "Login Google belum dikonfigurasi di Supabase Auth.";
    return m || "Terjadi kesalahan autentikasi.";
  }

  async function resolveUser(sb, authUser) {
    const meta = authUser.user_metadata || {};
    let profile = null;
    const { data } = await sb
      .from("profiles")
      .select("id,email,full_name,avatar_url,role,nim,angkatan,program_study,verified_at,created_at")
      .eq("id", authUser.id)
      .maybeSingle();
    profile = data;
    const role = profile?.role === "admin" ? "admin" : "mahasiswa";
    return {
      id: authUser.id,
      email: profile?.email || authUser.email,
      name: profile?.full_name || meta.full_name || meta.name || authUser.email,
      role,
      roleLabel: role === "admin" ? "Moderator" : "Mahasiswa",
      provider: authUser.app_metadata?.provider || "email",
      avatarUrl: profile?.avatar_url || meta.avatar_url || "",
      nim: profile?.nim || "",
      angkatan: profile?.angkatan || null,
      programStudy: profile?.program_study || "Software Engineering",
      verifiedAt: profile?.verified_at || null,
      createdAt: profile?.created_at || authUser.created_at || null,
    };
  }

  async function signIn(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, error: "Supabase belum dikonfigurasi di js/config.js." };
    const { data, error } = await sb.auth.signInWithPassword({
      email: String(email || "").trim().toLowerCase(),
      password,
    });
    if (error) return { ok: false, error: translateAuthError(error.message) };
    return { ok: true, user: await resolveUser(sb, data.user) };
  }

  async function signUp(fullName, email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, error: "Supabase belum dikonfigurasi di js/config.js." };
    const { data, error } = await sb.auth.signUp({
      email: String(email || "").trim().toLowerCase(),
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: baseUrl(),
      },
    });
    if (error) return { ok: false, error: translateAuthError(error.message) };
    if (!data.session) return { ok: true, needsEmail: true };
    return { ok: true, needsEmail: false, user: await resolveUser(sb, data.user) };
  }

  async function signInWithGoogle() {
    const sb = getClient();
    if (!sb || CFG.googleAuthEnabled === false) {
      return { ok: false, error: "Login Google belum dikonfigurasi. Gunakan email & kata sandi." };
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: baseUrl() },
    });
    return error ? { ok: false, error: translateAuthError(error.message) } : { ok: true };
  }

  async function resetPassword(email) {
    const sb = getClient();
    if (!sb) return { ok: false, error: "Supabase belum dikonfigurasi di js/config.js." };
    const { error } = await sb.auth.resetPasswordForEmail(String(email || "").trim().toLowerCase(), {
      redirectTo: baseUrl() + "?reset=1",
    });
    if (error) return { ok: false, error: translateAuthError(error.message) };
    return { ok: true };
  }

  async function updatePassword(password) {
    const sb = getClient();
    if (!sb) return { ok: false, error: "Supabase belum dikonfigurasi di js/config.js." };
    const { error } = await sb.auth.updateUser({ password });
    if (error) return { ok: false, error: translateAuthError(error.message) };
    return { ok: true };
  }

  async function updateProfile(userId, patch) {
    const sb = getClient();
    if (!sb) return { ok: false, error: "Supabase belum dikonfigurasi di js/config.js." };
    const { data, error } = await sb
      .from("profiles")
      .update(patch)
      .eq("id", userId)
      .select("id,email,full_name,avatar_url,role,nim,angkatan,program_study,verified_at,created_at")
      .single();
    if (error) return { ok: false, error: error.message };
    const authUser = (await sb.auth.getUser()).data.user;
    return { ok: true, user: await resolveUser(sb, authUser), profile: data };
  }

  async function restoreSession() {
    const sb = getClient();
    if (!sb) return null;
    const { data, error } = await sb.auth.getSession();
    if (error || !data.session?.user) return null;
    return resolveUser(sb, data.session.user);
  }

  async function signOut() {
    const sb = getClient();
    if (!sb) return;
    try { await sb.auth.signOut(); } catch (e) {}
  }

  function onAuthStateChange(callback) {
    const sb = getClient();
    if (!sb) return;
    sb.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session?.user) return;
      setTimeout(async () => {
        try { callback(await resolveUser(sb, session.user), event); } catch (e) {}
      }, 0);
    });
  }

  window.CSSEAuth = {
    configured,
    googleEnabled: Boolean(configured && CFG.googleAuthEnabled),
    demoAccountsEnabled: CFG.demoAccountsEnabled !== false,
    baseUrl,
    getClient,
    signIn,
    signUp,
    signInWithGoogle,
    resetPassword,
    updatePassword,
    updateProfile,
    restoreSession,
    signOut,
    onAuthStateChange,
  };
})();
