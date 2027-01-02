/* Showcase Project-CSSE — aplikasi SPA vanilla JS
   Backend: Supabase Auth + Postgres + Storage. Routing: hash router. */
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const CFG = window.CSSE_CONFIG || {};
const auth = window.CSSEAuth;

const state = {
  user: null,
  route: { path: "/", parts: [], name: "home", query: new URLSearchParams() },
  filter: "Semua",
  publicProjects: [],
  publicLoaded: false,
  adminProjects: [],
  rejectTarget: null,
  adminProfiles: {},
  mine: [],
  editing: null,
  formMedia: { thumbnail: null, screenshots: [], videoFileUrl: null },
  objectUrls: [],
  renderToken: 0,
};

/* ---------- Utilitas ---------- */
function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function safeUrl(value) {
  const u = String(value || "").trim();
  if (!u) return "";
  if (/^(https?:\/\/|\/|\.\/|assets\/|demos\/)/i.test(u)) return u;
  return "";
}
function mediaSrc(value) {
  return safeUrl(value);
}
function ytId(url) {
  const s = String(url || "");
  const m = s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/))([\w-]{6,})/);
  return m ? m[1] : null;
}
function splitList(value) {
  return String(value || "").split(",").map(s => s.trim()).filter(Boolean);
}
function fmtDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
function fmtDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function slugify(value) {
  return String(value || "project").toLowerCase().normalize("NFKD")
    .replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 50) || "project";
}
function statusClass(s) {
  return s === "Terbit" ? "status-terbit" : s === "Perlu revisi" ? "status-revisi" : "status-menunggu";
}
function isAdmin() { return state.user?.role === "admin"; }
function ownerName(p) { return p.owner?.full_name || p.owner?.name || "Mahasiswa"; }
function toast(text) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 3200);
}
function setMsg(id, text, ok) {
  const el = $("#" + id);
  if (!el) return;
  el.textContent = text || "";
  el.className = "form-msg " + (ok ? "success" : "error");
}
function clearMsg(id) {
  const el = $("#" + id);
  if (el) { el.textContent = ""; el.className = "form-msg"; }
}
function validEmail(v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v || "").trim()); }
function isUuid(v) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(v || "")); }
function mediaPlaceholder(p) {
  return `<div class="card-thumb card-thumb-fallback"><span>${esc(p.category || "Project")}</span><strong>${esc(p.name || "Project")}</strong></div>`;
}
function thumbHTML(p, cls = "card-thumb") {
  const src = mediaSrc(p.thumbnail_url);
  if (!src) return mediaPlaceholder(p).replace("card-thumb", cls);
  return `<img class="${cls}" src="${esc(src)}" alt="Thumbnail ${esc(p.name || "project")}" loading="lazy">`;
}

/* ---------- Tema ---------- */
const THEME_KEY = "csse-theme";
function syncThemeLabel() {
  const dark = document.documentElement.dataset.theme === "dark";
  const label = $("#themeToggleLabel");
  if (label) label.textContent = dark ? "Tema terang" : "Tema gelap";
  const btn = $("#themeToggle");
  if (btn) btn.setAttribute("aria-label", dark ? "Ganti ke tema terang" : "Ganti ke tema gelap");
}
$("#themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  syncThemeLabel();
});
window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", e => {
  let stored = null; try { stored = localStorage.getItem(THEME_KEY); } catch (err) {}
  if (!stored) {
    const t = e.matches ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    document.documentElement.style.colorScheme = t;
    syncThemeLabel();
  }
});

/* ---------- Header, navigasi per peran, footer ---------- */
const NAV_LINKS = {
  publik: [["Jelajahi", "/"]],
  mahasiswa: [["Jelajahi", "/"], ["Project saya", "/my-projects"], ["Submit project", "/submit"], ["Profil", "/profile"]],
  admin: [["Jelajahi", "/"], ["Dashboard admin", "/admin"], ["Profil", "/profile"]],
};
const FOOTERS = {
  publik: {
    tagline: "Jelajahi karya Software Engineering yang sudah terbit.",
    access: "Akses publik", c1t: "Eksplorasi", c1: [["Jelajahi", "/"], ["Masuk", "/login"], ["Daftar", "/register"]],
    c2t: "Informasi", c2: [["Tentang showcase", "/about"], ["Privasi", "/privacy"]],
  },
  mahasiswa: {
    tagline: "Kirim karya dan pantau status pengajuan dari satu tempat.",
    access: "Akses akun mahasiswa", c1t: "Ruang mahasiswa", c1: [["Project saya", "/my-projects"], ["Submit project", "/submit"], ["Profil", "/profile"]],
    c2t: "Dukungan", c2: [["Panduan pengajuan", "/guide"], ["Tentang showcase", "/about"]],
  },
  admin: {
    tagline: "Kelola pengajuan sebelum karya tampil di galeri publik.",
    access: "Akses khusus admin", c1t: "Area admin", c1: [["Dashboard", "/admin"], ["Lihat showcase", "/"], ["Tentang", "/about"]],
    c2t: "Dukungan", c2: [["Panduan moderasi", "/guide"], ["Privasi", "/privacy"]],
  },
};
function currentRole() { return state.user ? state.user.role : "publik"; }
function renderChrome() {
  const role = currentRole();
  document.documentElement.dataset.role = role;
  $(".auth-guest").hidden = Boolean(state.user);
  $(".auth-user").hidden = !state.user;

  if (state.user) {
    $("#userChipName").textContent = state.user.name;
    $("#userChipRole").textContent = state.user.roleLabel || (role === "admin" ? "Moderator" : "Mahasiswa");
    const avatar = $("#userAvatar");
    if (state.user.avatarUrl) { avatar.src = state.user.avatarUrl; avatar.hidden = false; } else { avatar.hidden = true; avatar.removeAttribute("src"); }
    const greeting = $("#mhsGreetingName");
    if (greeting) greeting.textContent = state.user.name.split(" ")[0];
  }

  const links = NAV_LINKS[role] || NAV_LINKS.publik;
  const navHTML = links.map(([label, path]) =>
    `<a href="#${path}" data-route="${path}">${esc(label)}</a>`).join("");
  $("#roleNav").innerHTML = navHTML;
  const mobileNav = $("#mobileNav");
  if (mobileNav) mobileNav.innerHTML = navHTML;

  const mobileAuth = $("#mobileAuth");
  if (mobileAuth) {
    if (state.user) {
      mobileAuth.innerHTML = `
        <div class="user-line"><span><strong>${esc(state.user.name)}</strong><small>${esc(state.user.email)} · ${esc(state.user.roleLabel || "Mahasiswa")}</small></span></div>
        <a class="btn btn-ghost" href="#/profile">Edit profil</a>
        <button class="btn btn-danger" type="button" data-action="logout">Keluar</button>`;
    } else {
      mobileAuth.innerHTML = `<a class="btn btn-primary" href="#/login">Masuk</a><a class="btn btn-ghost" href="#/register">Daftar</a>`;
    }
  }

  const f = FOOTERS[role] || FOOTERS.publik;
  $("#footerTagline").textContent = f.tagline;
  $("#footerAccess").textContent = f.access;
  $("#footerCol1Title").textContent = f.c1t;
  $("#footerCol2Title").textContent = f.c2t;
  $("#footerCol1Links").innerHTML = f.c1.map(([l, p]) => `<a href="#${p}">${esc(l)}</a>`).join("");
  $("#footerCol2Links").innerHTML = f.c2.map(([l, p]) => `<a href="#${p}">${esc(l)}</a>`).join("");
  updateNavActive();
}
function updateNavActive() {
  const path = state.route.path;
  $$("#roleNav a, #mobileNav a").forEach(a => {
    const target = a.dataset.route;
    const active = target === "/" ? path === "/" : (path === target || path.startsWith(target + "/"));
    a.classList.toggle("nav-active", active);
    if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
}
function closeMobileMenu() {
  const menu = $("#mobileMenu"), btn = $("#menuToggle");
  if (!menu) return;
  menu.hidden = true;
  if (btn) { btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-label", "Buka menu"); }
}
$("#menuToggle").addEventListener("click", () => {
  const menu = $("#mobileMenu"), btn = $("#menuToggle");
  const open = menu.hidden;
  menu.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
  btn.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if (!$("#lightbox")?.hidden) closeLightbox();
    closeLogout(); closeMobileMenu(); closeRejectModal();
    return;
  }
  if ($("#lightbox") && !$("#lightbox").hidden) {
    if (e.key === "+" || e.key === "=") { e.preventDefault(); setLightboxScale(lightboxState.scale + 0.5); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); setLightboxScale(lightboxState.scale - 0.5); }
    else if (e.key === "0") { e.preventDefault(); resetLightboxTransform(); }
  }
});

/* ---------- Router (hash) ---------- */
function parseHash() {
  let raw = location.hash.startsWith("#") ? location.hash.slice(1) : "";
  if (!raw || raw === "/") return { path: "/", parts: [], name: "home", query: new URLSearchParams() };
  if (!raw.startsWith("/")) raw = "/" + raw;
  const [pathPart, queryPart] = raw.split("?");
  const path = (pathPart.replace(/\/+$/, "") || "/");
  let parts = path.split("/").filter(Boolean);
  try { parts = parts.map(decodeURIComponent); } catch (e) {}
  return { path, parts, name: "notfound", query: new URLSearchParams(queryPart || "") };
}
function navigate(path, replace = false) {
  const target = "#" + (String(path).startsWith("/") ? path : "/" + path);
  if (replace) {
    history.replaceState(null, "", location.pathname + location.search + target);
    renderRoute();
  } else if (location.hash !== target) {
    location.hash = target;
  } else {
    renderRoute();
  }
}
function resolveRoute(r) {
  const [p0, p1] = r.parts;
  if (r.parts.length === 0) return "home";
  if (p0 === "projects" && p1 && r.parts.length === 2) return "detail";
  if (p0 === "users" && p1 && r.parts.length === 2) return "user";
  if (p0 === "profile" && r.parts.length === 1) return "profile";
  if (p0 === "login" && r.parts.length === 1) return "login";
  if (p0 === "register" && r.parts.length === 1) return "register";
  if (p0 === "verify" && r.parts.length === 1) return "verify";
  if (p0 === "submit" && (r.parts.length === 1 || r.parts.length === 2)) return "submit";
  if (p0 === "my-projects" && r.parts.length === 1) return "myprojects";
  if (p0 === "admin" && r.parts.length === 1) return "admin";
  if (p0 === "reset-password" && r.parts.length === 1) return "reset";
  if (["about", "privacy", "guide"].includes(p0) && r.parts.length === 1) return "info";
  return "notfound";
}
function showView(name) {
  $$(".view").forEach(v => {
    const active = v.dataset.view === name;
    v.hidden = !active;
    if (active) { v.classList.remove("view-enter"); void v.offsetWidth; v.classList.add("view-enter"); }
  });
  const rootEl = document.documentElement;
  const prev = rootEl.style.scrollBehavior;
  rootEl.style.scrollBehavior = "auto";
  window.scrollTo(0, 0);
  rootEl.style.scrollBehavior = prev;
}
function setTitle(title) {
  document.title = title ? `${title} — Showcase Project CSSE` : "Showcase Project — School of Computer Science Software Engineering";
}
async function renderRoute() {
  const r = parseHash();
  if (/access_token=|error_description=|type=recovery/.test(location.hash)) return;
  const name = resolveRoute(r);
  r.name = name;
  state.route = r;
  const token = ++state.renderToken;

  /* Guard peran */
  const userRoutes = ["profile", "verify", "submit", "myprojects"];
  if (userRoutes.includes(name) && !state.user) {
    setTitle("Masuk");
    navigate("/login", true);
    return;
  }
  if (name === "admin") {
    if (!state.user) { setTitle("Masuk"); navigate("/login", true); return; }
    if (!isAdmin()) { toast("Halaman admin hanya untuk moderator."); navigate("/my-projects", true); return; }
  }
  if ((name === "login" || name === "register") && state.user) {
    navigate(isAdmin() ? "/admin" : "/my-projects", true);
    return;
  }
  if (name === "verify" && state.user?.role === "admin") {
    navigate("/admin", true); return;
  }

  showView(name);
  updateNavActive();
  closeMobileMenu();

  try {
    if (name === "home") {
      setTitle("");
      await renderHome(token);
    } else if (name === "detail") {
      setTitle("Detail project");
      await renderDetail(r.parts[1], token);
    } else if (name === "user") {
      setTitle("Profil mahasiswa");
      await renderUserProfile(r.parts[1], token);
    } else if (name === "profile") {
      setTitle("Profil saya");
      await renderOwnProfile(token);
    } else if (name === "login") {
      setTitle("Masuk");
      clearMsg("loginMsg");
    } else if (name === "register") {
      setTitle("Buat akun");
      clearMsg("registerMsg");
    } else if (name === "verify") {
      setTitle("Verifikasi mahasiswa");
      initVerifyView();
    } else if (name === "submit") {
      setTitle(r.parts[1] ? "Edit project" : "Submit project");
      await renderSubmit(r.parts[1] || null, token);
    } else if (name === "myprojects") {
      setTitle("Project saya");
      await renderMyProjects(token);
    } else if (name === "admin") {
      setTitle("Dashboard admin");
      await renderAdmin(token);
    } else if (name === "info") {
      renderInfo(r.parts[0]);
    } else if (name === "reset") {
      setTitle("Atur ulang kata sandi");
      clearMsg("resetMsg");
    } else if (name === "notfound") {
      setTitle("Halaman tidak ditemukan");
    }
  } catch (err) {
    console.error(err);
    toast(err?.message || "Terjadi kesalahan saat memuat data.");
  }
}
window.addEventListener("hashchange", () => { renderRoute(); });

/* ---------- Akses data Supabase ---------- */
function sb() { return auth.getClient(); }
async function fetchPublicProfiles(ids) {
  const map = {};
  const unique = [...new Set((ids || []).filter(Boolean))];
  if (!unique.length) return map;
  const { data, error } = await sb().from("public_profiles").select("*").in("id", unique);
  if (error) throw error;
  (data || []).forEach(p => { map[p.id] = p; });
  return map;
}
async function loadPublicProjects() {
  const { data, error } = await sb().from("projects").select("*")
    .eq("status", "Terbit").order("published_at", { ascending: false });
  if (error) throw error;
  const owners = await fetchPublicProfiles((data || []).map(p => p.owner_id));
  state.publicProjects = (data || []).map(p => ({ ...p, owner: owners[p.owner_id] || null }));
  state.publicLoaded = true;
}

/* ---------- Kartu project ---------- */
function teamExtraCount(p) {
  const author = ownerName(p).trim().toLowerCase();
  const members = [...new Set((p.team_members || []).map(m => String(m).trim()).filter(Boolean))];
  return members.filter(m => m.toLowerCase() !== author).length;
}
function cardHTML(p) {
  const name = ownerName(p);
  const extra = teamExtraCount(p);
  const teamTitle = (p.team_members || []).join(", ");
  const progressTag = p.progress_status === "In Progress"
    ? `<span class="tag tag-progress">In Progress</span>`
    : `<span class="tag">Completed</span>`;
  return `<article class="card">
    ${thumbHTML(p)}
    <div class="tag-row"><span class="tag">${esc(p.category)}</span>${progressTag}</div>
    <h2><a href="#/projects/${encodeURIComponent(p.slug)}" style="color:inherit;text-decoration:none">${esc(p.name)}</a></h2>
    <p class="desc">${esc(p.description)}</p>
    <div class="card-sep"></div>
    <div class="card-foot">
      <a class="creator" href="#/users/${encodeURIComponent(p.owner_id)}"${teamTitle ? ` title="Tim: ${esc(teamTitle)}"` : ""}>${esc(name)}${extra > 0 ? ` <span class="team-more">+${extra}</span>` : ""}</a>
      <a class="link-arrow" href="#/projects/${encodeURIComponent(p.slug)}">Lihat detail →</a>
    </div>
  </article>`;
}
function renderCards() {
  const list = state.publicProjects.filter(p => state.filter === "Semua" || p.category === state.filter);
  const count = $("#projectCount");
  if (count) count.textContent = `${list.length} project`;
  const box = $("#projectCards");
  if (!box) return;
  if (!state.publicLoaded) {
    box.innerHTML = `<div class="loading">Memuat project dari Supabase…</div>`;
    return;
  }
  box.innerHTML = list.length
    ? list.map(cardHTML).join("")
    : `<div class="empty-state" style="grid-column:1/-1"><h2>Belum ada project</h2><p>Belum ada project terbit pada kategori ini.</p></div>`;
}
async function renderHome(token) {
  if (state.publicLoaded) renderCards(); else renderCards();
  try {
    await loadPublicProjects();
    if (token !== state.renderToken) return;
    renderCards();
  } catch (err) {
    if (token !== state.renderToken) return;
    if (!state.publicLoaded) {
      $("#projectCount").textContent = "Gagal memuat";
      $("#projectCards").innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h2>Gagal memuat project</h2><p>${esc(err.message || "Periksa koneksi lalu coba lagi.")}</p></div>`;
    }
  }
}
$$(".chip").forEach(ch => ch.addEventListener("click", () => {
  state.filter = ch.dataset.filter;
  $$(".chip").forEach(c => c.classList.toggle("chip-active", c === ch));
  renderCards();
}));

/* ---------- Detail project ---------- */
function detailVideoHTML(p) {
  if (mediaSrc(p.video_file_url)) {
    return `<video class="detail-video detail-video-main" controls preload="metadata" src="${esc(mediaSrc(p.video_file_url))}">Browser kamu tidak mendukung pemutar video.</video>`;
  }
  const yt = ytId(p.video_url);
  if (yt) {
    return `<button type="button" class="yt-facade" data-yt="${esc(yt)}" aria-label="Putar video demo YouTube">
      <img src="https://i.ytimg.com/vi/${encodeURIComponent(yt)}/hqdefault.jpg" alt="" loading="lazy">
      <span class="yt-play">▶ Putar video</span></button>`;
  }
  return "";
}
function linkIcon(kind) {
  const icons = {
    demo: `<svg class="link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>`,
    repo: `<svg class="link-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.7.5.6 5.6.6 11.9c0 5 3.2 9.2 7.7 10.7.6.1.8-.2.8-.5v-1.8c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.3-1.6-1.3-1.6-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.5-.3-5.1-1.3-5.1-5.6 0-1.2.4-2.2 1.2-3-.1-.3-.5-1.4.1-3 0 0 .9-.3 3.1 1.2a10.7 10.7 0 0 1 5.6 0c2.2-1.5 3.1-1.2 3.1-1.2.6 1.6.2 2.7.1 3 .7.8 1.2 1.8 1.2 3 0 4.3-2.6 5.3-5.1 5.6.4.4.8 1.1.8 2.2v3.3c0 .3.2.6.8.5a11.3 11.3 0 0 0 7.7-10.7C23.4 5.6 18.3.5 12 .5Z"/></svg>`,
    extra: `<svg class="link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.1 1.1"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.1-1.1"/></svg>`,
    youtube: `<svg class="link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="m10 9 5 3-5 3Z" fill="currentColor" stroke="none"/></svg>`,
    video: `<svg class="link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 4-2v8l-4-2Z"/></svg>`,
  };
  return icons[kind] || icons.extra;
}
function adminModerationHTML(p) {
  if (!isAdmin()) return "";
  return `<div class="admin-moderation-bar">
    <div>
      <p class="eyebrow">Moderasi admin</p>
      <p class="admin-moderation-status">Status pengajuan: <strong>${esc(p.status)}</strong>${p.status === "Perlu revisi" && p.rejection_reason ? ` · Alasan revisi: ${esc(p.rejection_reason)}` : ""}</p>
    </div>
    <div class="review-actions">
      ${p.status !== "Terbit" ? `<button class="btn btn-primary btn-sm" type="button" data-admin-detail="approve" data-id="${esc(p.id)}">Setujui &amp; terbitkan</button>` : ""}
      <button class="btn btn-ghost btn-sm" type="button" data-admin-detail="reject" data-id="${esc(p.id)}" data-name="${esc(p.name)}" data-reason="${esc(p.rejection_reason || "")}">${p.status === "Perlu revisi" ? "Ubah alasan revisi" : "Minta revisi"}</button>
      <button class="btn btn-danger btn-sm" type="button" data-admin-detail="delete" data-id="${esc(p.id)}" data-name="${esc(p.name)}">Hapus project</button>
    </div>
  </div>`;
}
function detailHTML(p) {
  const owner = p.owner || {};
  const ownerNm = ownerName(p);
  const isOwner = state.user && state.user.id === p.owner_id;
  const canSee = p.status === "Terbit" || isOwner || isAdmin();
  if (!canSee) return `<div class="empty-state"><h2>Project belum dipublikasikan</h2><p>Project ini belum terbit di showcase.</p><a class="btn btn-primary" href="#/">Kembali ke showcase</a></div>`;
  const statusNotice = p.status !== "Terbit" && !isAdmin() ? `
    <div class="notice ${p.status === "Perlu revisi" ? "notice-bad" : "notice-warn"}">
      <strong>Status pengajuan: ${esc(p.status)}</strong>
      ${p.status === "Perlu revisi" && p.rejection_reason ? `Alasan revisi: ${esc(p.rejection_reason)}` : "Project ini hanya terlihat oleh pemilik dan admin sampai disetujui."}
      ${isOwner ? `<div style="margin-top:8px"><a class="btn btn-primary btn-sm" href="#/submit/${encodeURIComponent(p.id)}">Edit / kirim ulang</a></div>` : ""}
    </div>` : "";
  const backLink = isAdmin()
    ? `<a class="link-arrow back-link" href="#/admin">← Dashboard admin</a>`
    : `<a class="link-arrow back-link" href="#/">← Semua project</a>`;
  const shots = (Array.isArray(p.screenshot_urls) ? p.screenshot_urls : []).map(safeUrl).filter(Boolean);
  const links = [];
  if (safeUrl(p.demo_url)) links.push({ icon: "demo", label: "Buka demo", url: p.demo_url });
  if (safeUrl(p.repo_url)) links.push({ icon: "repo", label: "Repositori", url: p.repo_url });
  if (safeUrl(p.extra_url)) links.push({ icon: "extra", label: "Link tambahan", url: p.extra_url });
  if (safeUrl(p.video_url)) links.push({ icon: "youtube", label: "Tautan video YouTube", url: p.video_url });
  if (safeUrl(p.video_file_url)) links.push({ icon: "video", label: "Unduh / buka file video", url: p.video_file_url });
  const team = (p.team_members || []).length ? p.team_members.join(", ") : ownerNm;
  const tags = (p.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("");
  const video = detailVideoHTML(p);
  return `
    ${backLink}
    <p class="eyebrow">${esc(p.category)} · ${esc(p.progress_status)}</p>
    <h1>${esc(p.name)}</h1>
    <p class="lead">${esc(p.description)}</p>
    ${adminModerationHTML(p)}
    ${statusNotice}
    <div class="detail-hero">
      <div class="detail-media">
        ${video}
        ${shots.length ? `<h3>Screenshot</h3><div class="screenshot-grid">${shots.map(src => `<button type="button" class="screenshot-btn" data-lightbox-src="${esc(src)}" data-lightbox-alt="Screenshot ${esc(p.name)}" aria-label="Perbesar screenshot ${esc(p.name)}"><img src="${esc(src)}" alt="Screenshot ${esc(p.name)}" loading="lazy"></button>`).join("")}</div>` : ""}
        <h2>Tentang project</h2>
        <p>${esc(p.description)}</p>
        <div class="tag-row">${tags || `<span class="tag">${esc(p.category)}</span>`}</div>
      </div>
      <aside class="form-panel detail-info">
        <dl class="meta-list">
          <div><dt>Dibuat oleh</dt><dd><a class="person-link" href="#/users/${encodeURIComponent(p.owner_id)}">${esc(ownerNm)} →</a><br>${esc(owner.program_study || "Software Engineering")}${owner.angkatan ? ` · Angkatan ${esc(owner.angkatan)}` : ""}</dd></div>
          <div><dt>Anggota tim</dt><dd>${esc(team)}</dd></div>
          <div><dt>Kategori</dt><dd>${esc(p.category)}</dd></div>
          <div><dt>Status pengerjaan</dt><dd>${esc(p.progress_status)}</dd></div>
          ${p.published_at ? `<div><dt>Dipublikasikan</dt><dd>${esc(fmtDate(p.published_at))}</dd></div>` : ""}
          ${p.created_at ? `<div><dt>Tanggal dikirim</dt><dd>${esc(fmtDate(p.created_at))}</dd></div>` : ""}
          <div><dt>Tautan project</dt><dd class="link-list">
            ${links.length ? links.map(l => `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${linkIcon(l.icon)}<span>${esc(l.label)}</span><span class="link-ext" aria-hidden="true">↗</span></a>`).join("") : "<span>Belum ada tautan.</span>"}
          </dd></div>
        </dl>
      </aside>
    </div>`;
}
async function renderDetail(slug, token) {
  const box = $("#detailContent");
  box.innerHTML = `<div class="loading">Memuat detail project…</div>`;
  const { data, error } = await sb().from("projects").select("*").eq("slug", slug).maybeSingle();
  if (token !== state.renderToken) return;
  if (error) throw error;
  if (!data) {
    showView("notfound"); setTitle("Halaman tidak ditemukan"); return;
  }
  const owners = await fetchPublicProfiles([data.owner_id]);
  if (token !== state.renderToken) return;
  data.owner = owners[data.owner_id] || null;
  setTitle(data.name);
  box.innerHTML = detailHTML(data);
}

/* ---------- Profil publik ---------- */
async function renderUserProfile(id, token) {
  if (!isUuid(id)) { showView("notfound"); setTitle("Halaman tidak ditemukan"); return; }
  const box = $("#userContent");
  box.innerHTML = `<div class="loading">Memuat profil…</div>`;
  const { data: profile, error } = await sb().from("public_profiles").select("*").eq("id", id).maybeSingle();
  if (token !== state.renderToken) return;
  if (error) throw error;
  if (!profile) { showView("notfound"); setTitle("Halaman tidak ditemukan"); return; }
  const { data: projects, error: perr } = await sb().from("projects").select("*")
    .eq("owner_id", id).eq("status", "Terbit").order("published_at", { ascending: false });
  if (token !== state.renderToken) return;
  if (perr) throw perr;
  const withOwner = (projects || []).map(p => ({ ...p, owner: profile }));
  const initials = (profile.full_name || "M").split(" ").map(s => s[0]).slice(0, 2).join("").toUpperCase();
  setTitle(profile.full_name || "Profil mahasiswa");
  box.innerHTML = `
    <a class="link-arrow back-link" href="#/">← Kembali ke showcase</a>
    <div class="profile-head">
      ${profile.avatar_url ? `<img class="profile-avatar" src="${esc(safeUrl(profile.avatar_url))}" alt="">` : `<div class="profile-avatar-fallback" aria-hidden="true">${esc(initials)}</div>`}
      <div>
        <p class="eyebrow">${profile.verified_at ? "Mahasiswa Terverifikasi" : "Mahasiswa"}</p>
        <h1>${esc(profile.full_name || "Mahasiswa")}</h1>
      </div>
    </div>
    <dl class="meta-list" style="max-width:640px">
      <div><dt>Program studi</dt><dd>${esc(profile.program_study || "Software Engineering")}</dd></div>
      ${profile.angkatan ? `<div><dt>Angkatan</dt><dd>${esc(profile.angkatan)}</dd></div>` : ""}
      <div><dt>Bergabung</dt><dd>${esc(fmtDate(profile.created_at))}</dd></div>
    </dl>
    ${state.user?.id === profile.id ? `<p><a class="btn btn-ghost btn-sm" href="#/profile">Edit profil saya</a></p>` : ""}
    <h2 class="section-title">Project ${esc((profile.full_name || "Mahasiswa").split(" ")[0])} <small>${withOwner.length} project</small></h2>
    <div class="cards">${withOwner.length ? withOwner.map(cardHTML).join("") : `<div class="empty-state" style="grid-column:1/-1"><h3>Belum ada project terbit</h3><p>Project yang sudah disetujui admin akan tampil di sini.</p></div>`}</div>`;
}

/* ---------- Profil sendiri (editable) ---------- */
async function renderOwnProfile(token) {
  const box = $("#profileContent");
  box.innerHTML = `<div class="loading">Memuat profil…</div>`;
  const { data: profile, error } = await sb().from("profiles").select("*").eq("id", state.user.id).single();
  if (token !== state.renderToken) return;
  if (error) throw error;
  const initials = (profile.full_name || state.user.name || "M").split(" ").map(s => s[0]).slice(0, 2).join("").toUpperCase();
  box.innerHTML = `
    <p class="eyebrow">Akun Saya</p>
    <div class="profile-head">
      ${profile.avatar_url ? `<img class="profile-avatar" src="${esc(safeUrl(profile.avatar_url))}" alt="">` : `<div class="profile-avatar-fallback" aria-hidden="true">${esc(initials)}</div>`}
      <div><h1>${esc(profile.full_name || state.user.name)}</h1>
        <p class="lead" style="margin:0">${esc(profile.email)} · ${esc(profile.role === "admin" ? "Moderator" : "Mahasiswa")}</p></div>
    </div>
    <div class="settings-grid">
      <div class="form-panel">
        <h2>Edit profil</h2>
        <form id="profileForm" novalidate>
          <label class="field-label" for="profileName">Nama lengkap</label>
          <input class="field-input" id="profileName" value="${esc(profile.full_name || "")}" autocomplete="name" required>
          <label class="field-label" for="profileEmail">Email</label>
          <input class="field-input" id="profileEmail" value="${esc(profile.email || "")}" readonly>
          <label class="field-label" for="profileProgram">Program studi</label>
          <input class="field-input" id="profileProgram" value="${esc(profile.program_study || "Software Engineering")}">
          <label class="field-label" for="profileNim">NIM</label>
          <input class="field-input" id="profileNim" inputmode="numeric" maxlength="10" value="${esc(profile.nim || "")}" placeholder="Contoh: 2701234567">
          <p class="field-note">Dua digit pertama NIM dibaca sebagai angkatan. Kosongkan bila belum verifikasi.</p>
          <label class="field-label" for="profileAngkatan">Angkatan</label>
          <input class="field-input" id="profileAngkatan" value="${profile.angkatan ? esc(profile.angkatan) : ""}" placeholder="Otomatis dari NIM" readonly>
          <p class="form-msg" id="profileMsg" role="status"></p>
          <div class="form-actions">
            <a class="btn btn-ghost" href="#/my-projects">← Project saya</a>
            <button class="btn btn-primary" type="submit">Simpan profil</button>
          </div>
        </form>
      </div>
      <aside class="side-panel">
        <p class="eyebrow">Status akun</p>
        <h2>${profile.verified_at ? "Terverifikasi" : "Belum verifikasi NIM"}</h2>
        <dl class="meta-list">
          <div><dt>Peran</dt><dd>${esc(profile.role === "admin" ? "Moderator / Admin" : "Mahasiswa")}</dd></div>
          <div><dt>Bergabung</dt><dd>${esc(fmtDate(profile.created_at))}</dd></div>
          <div><dt>Verifikasi NIM</dt><dd>${profile.verified_at ? esc(fmtDate(profile.verified_at)) : "Belum"}</dd></div>
        </dl>
        ${!profile.nim ? `<p style="margin-top:14px"><a class="btn btn-primary btn-sm" href="#/verify">Verifikasi NIM sekarang</a></p>` : ""}
      </aside>
    </div>`;
  const nim = $("#profileNim"), ang = $("#profileAngkatan");
  nim.addEventListener("input", () => {
    const digits = nim.value.replace(/\D/g, "").slice(0, 10);
    nim.value = digits;
    ang.value = digits.length >= 2 ? digits.slice(0, 2) : "";
  });
  $("#profileForm").addEventListener("submit", async e => {
    e.preventDefault();
    const name = $("#profileName").value.trim();
    const program = $("#profileProgram").value.trim() || "Software Engineering";
    const nimVal = $("#profileNim").value.replace(/\D/g, "");
    if (!name) { setMsg("profileMsg", "Nama lengkap wajib diisi.", false); return; }
    if (nimVal && nimVal.length !== 10) { setMsg("profileMsg", "NIM harus 10 digit angka.", false); return; }
    const btn = e.submitter || $("#profileForm button[type=submit]");
    if (btn) btn.disabled = true;
    const res = await auth.updateProfile(state.user.id, {
      full_name: name, program_study: program, nim: nimVal || null,
    });
    if (btn) btn.disabled = false;
    if (!res.ok) { setMsg("profileMsg", res.error || "Gagal menyimpan profil.", false); return; }
    state.user = res.user;
    renderChrome();
    setMsg("profileMsg", "Profil tersimpan.", true);
    toast("Profil berhasil diperbarui.");
  });
}

/* ---------- Verifikasi mahasiswa ---------- */
function initVerifyView() {
  clearMsg("verifyMsg");
  const u = state.user;
  if (!u) return;
  $("#nimInput").value = u.nim || "";
  $("#cohortInput").value = u.angkatan || (u.nim ? u.nim.slice(0, 2) : "");
  $("#regDateInput").value = fmtDate(u.createdAt);
}
$("#nimInput").addEventListener("input", e => {
  const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
  e.target.value = digits;
  $("#cohortInput").value = digits.length >= 2 ? digits.slice(0, 2) : "";
});
$("#verifyForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!state.user) { navigate("/login"); return; }
  const digits = $("#nimInput").value.replace(/\D/g, "");
  if (digits.length !== 10) { setMsg("verifyMsg", "NIM harus 10 digit angka.", false); return; }
  const btn = e.submitter || $("#verifyForm button[type=submit]");
  if (btn) btn.disabled = true;
  const res = await auth.updateProfile(state.user.id, { nim: digits });
  if (btn) btn.disabled = false;
  if (!res.ok) { setMsg("verifyMsg", res.error || "Gagal menyimpan NIM.", false); return; }
  state.user = res.user;
  renderChrome();
  toast("NIM terverifikasi. Angkatan " + (res.user.angkatan || "") + ".");
  navigate("/my-projects");
});

/* ---------- Dashboard mahasiswa ---------- */
async function renderMyProjects(token) {
  const statsBox = $("#mhsStats");
  const box = $("#mhsContent");
  box.innerHTML = `<div class="loading">Memuat project saya…</div>`;
  const { data, error } = await sb().from("projects").select("*")
    .eq("owner_id", state.user.id).order("created_at", { ascending: false });
  if (token !== state.renderToken) return;
  if (error) throw error;
  state.mine = data || [];
  const counts = { total: state.mine.length, menunggu: 0, terbit: 0, revisi: 0 };
  state.mine.forEach(p => {
    if (p.status === "Menunggu review") counts.menunggu++;
    else if (p.status === "Terbit") counts.terbit++;
    else counts.revisi++;
  });
  statsBox.innerHTML = [["Total project", counts.total], ["Menunggu review", counts.menunggu], ["Terbit", counts.terbit], ["Perlu revisi", counts.revisi]]
    .map(([l, v]) => `<div class="stat"><small>${l}</small><strong>${v}</strong></div>`).join("");
  if (!state.mine.length) {
    box.innerHTML = `<div class="empty-state"><h2>Belum ada pengajuan</h2><p>Kirim project pertamamu untuk ditinjau admin.</p><a class="btn btn-primary" href="#/submit">+ Submit project</a></div>`;
    return;
  }
  box.innerHTML = `<div class="table-wrap"><table class="data-table">
    <thead><tr><th>Project</th><th>Kategori</th><th>Tanggal dikirim</th><th>Status</th><th>Aksi</th></tr></thead>
    <tbody>${state.mine.map(p => {
      const reason = p.status === "Perlu revisi" ? `
        <tr class="moderation-row"><td colspan="5" data-label=""><div class="rejection-note"><strong>Alasan revisi</strong>${esc(p.rejection_reason || "Admin meminta perbaikan.")}</div>
        <div style="margin-top:8px"><a class="btn btn-primary btn-sm" href="#/submit/${encodeURIComponent(p.id)}">Perbaiki &amp; kirim ulang</a></div></td></tr>` : "";
      return `<tr>
        <td data-label="Project"><strong>${esc(p.name)}</strong></td>
        <td data-label="Kategori">${esc(p.category)}</td>
        <td data-label="Tanggal dikirim">${esc(fmtDate(p.created_at))}</td>
        <td data-label="Status"><span class="pill-status ${statusClass(p.status)}">${esc(p.status)}</span></td>
        <td data-label="Aksi"><div class="cell-actions">
          <a class="link-arrow" href="#/projects/${encodeURIComponent(p.slug)}">Lihat</a>
          <a class="link-arrow" href="#/submit/${encodeURIComponent(p.id)}">Edit</a>
          <button class="link-btn link-danger" type="button" data-action="delete-own" data-id="${esc(p.id)}" data-name="${esc(p.name)}">Hapus</button>
        </div></td>
      </tr>${reason}`;
    }).join("")}</tbody></table></div>`;
}
document.addEventListener("click", async e => {
  const del = e.target.closest('[data-action="delete-own"]');
  if (!del) return;
  const id = del.dataset.id;
  if (!window.confirm(`Hapus project "${del.dataset.name || ""}"? Tindakan ini tidak bisa dibatalkan.`)) return;
  del.disabled = true;
  const { error } = await sb().from("projects").delete().eq("id", id);
  del.disabled = false;
  if (error) { toast("Gagal menghapus: " + error.message); return; }
  toast("Project dihapus.");
  state.publicLoaded = false;
  renderRoute();
});

/* ---------- Dashboard admin ---------- */
async function renderAdmin(token) {
  const statsBox = $("#adminStats"), box = $("#adminContent"), auditBox = $("#auditContent");
  box.innerHTML = `<div class="loading">Memuat semua project…</div>`;
  auditBox.innerHTML = `<div class="loading">Memuat audit log…</div>`;
  const [projRes, logRes, profRes] = await Promise.all([
    sb().from("projects").select("*").order("created_at", { ascending: false }),
    sb().from("moderation_logs").select("*").order("created_at", { ascending: false }).limit(100),
    sb().from("public_profiles").select("*"),
  ]);
  if (token !== state.renderToken) return;
  if (projRes.error) throw projRes.error;
  if (logRes.error) throw logRes.error;
  const profiles = {};
  (profRes.data || []).forEach(p => { profiles[p.id] = p; });
  state.adminProfiles = profiles;
  state.adminProjects = (projRes.data || []).map(p => ({ ...p, owner: profiles[p.owner_id] || null }));
  renderAdminTable();
  renderAudit(logRes.data || [], profiles);
}
function renderAdminTable() {
  const list = state.adminProjects;
  const counts = { total: list.length, menunggu: 0, terbit: 0, revisi: 0 };
  list.forEach(p => {
    if (p.status === "Menunggu review") counts.menunggu++;
    else if (p.status === "Terbit") counts.terbit++;
    else counts.revisi++;
  });
  $("#adminStats").innerHTML = [["Total project", counts.total], ["Menunggu review", counts.menunggu], ["Terbit", counts.terbit], ["Perlu revisi", counts.revisi]]
    .map(([l, v]) => `<div class="stat"><small>${l}</small><strong>${v}</strong></div>`).join("");
  $("#adminCount").textContent = `${list.length} pengajuan`;
  const box = $("#adminContent");
  if (!list.length) {
    box.innerHTML = `<div class="empty-state"><h2>Belum ada project</h2><p>Pengajuan mahasiswa akan tampil di sini.</p></div>`;
    return;
  }
  box.innerHTML = `<div class="table-wrap"><table class="data-table" id="adminTable">
    <thead><tr><th>Project</th><th>Pengirim</th><th>Tanggal dikirim</th><th>Status</th><th>Aksi</th></tr></thead>
    <tbody>${list.map(p => `<tr class="clickable-row" data-project-slug="${esc(p.slug)}">
      <td data-label="Project"><a class="project-row-link" href="#/projects/${encodeURIComponent(p.slug)}"><strong>${esc(p.name)}</strong></a><br><small style="color:var(--muted)">${esc(p.category)} · ${esc(p.progress_status)}</small></td>
      <td data-label="Pengirim">${esc(ownerName(p))}</td>
      <td data-label="Tanggal dikirim">${esc(fmtDate(p.created_at))}</td>
      <td data-label="Status"><span class="status-plain">${esc(p.status)}</span></td>
      <td data-label="Aksi"><a class="review-toggle" href="#/projects/${encodeURIComponent(p.slug)}">Lihat &amp; tinjau →</a></td>
    </tr>`).join("")}</tbody></table></div>`;
}
function renderAudit(logs, profiles) {
  const box = $("#auditContent");
  if (!logs.length) {
    box.innerHTML = `<div class="empty-state"><p>Belum ada catatan moderasi.</p></div>`;
    return;
  }
  box.innerHTML = `<div class="table-wrap"><table class="data-table">
    <thead><tr><th>Waktu</th><th>Project</th><th>Aksi</th><th>Alasan / catatan</th><th>Oleh</th></tr></thead>
    <tbody>${logs.map(l => {
      const who = profiles[l.reviewer_id]?.full_name || "Admin";
      const cls = l.action === "Terbit" ? "audit-terbit" : l.action === "Dihapus" ? "audit-dihapus" : "audit-revisi";
      return `<tr>
        <td data-label="Waktu">${esc(fmtDateTime(l.created_at))}</td>
        <td data-label="Project"><strong>${esc(l.project_name)}</strong></td>
        <td data-label="Aksi"><span class="audit-action ${cls}">${esc(l.action)}</span></td>
        <td data-label="Alasan / catatan">${esc(l.reason || "—")}</td>
        <td data-label="Oleh">${esc(who)}</td>
      </tr>`;
    }).join("")}</tbody></table></div>`;
}
const rejectModal = $("#rejectModal");
function openRejectModal(target) {
  state.rejectTarget = target;
  $("#rejectProjectName").textContent = `Project: ${target.name}`;
  $("#rejectReason").value = target.reason || "";
  setMsg("rejectMsg", "", true);
  rejectModal.hidden = false;
}
function closeRejectModal() {
  if (rejectModal) rejectModal.hidden = true;
  state.rejectTarget = null;
}
$("#rejectCancel").addEventListener("click", closeRejectModal);
rejectModal.addEventListener("click", e => { if (e.target === rejectModal) closeRejectModal(); });
$("#rejectConfirm").addEventListener("click", async () => {
  const target = state.rejectTarget;
  if (!target) return;
  const reason = $("#rejectReason").value.trim();
  if (!reason) {
    setMsg("rejectMsg", "Alasan revisi wajib diisi.", false);
    $("#rejectReason").focus();
    return;
  }
  const btn = $("#rejectConfirm");
  btn.disabled = true;
  const { error } = await sb().from("projects").update({ status: "Perlu revisi", rejection_reason: reason }).eq("id", target.id);
  btn.disabled = false;
  if (error) { setMsg("rejectMsg", "Gagal mengirim revisi: " + error.message, false); return; }
  closeRejectModal();
  toast("Revisi dikirim ke mahasiswa.");
  state.publicLoaded = false;
  await renderRoute();
});
document.addEventListener("click", async e => {
  const detailAct = e.target.closest("[data-admin-detail]");
  if (detailAct) {
    const id = detailAct.dataset.id;
    const action = detailAct.dataset.adminDetail;
    if (action === "reject") {
      openRejectModal({ id, name: detailAct.dataset.name || "Project", reason: detailAct.dataset.reason || "" });
      setTimeout(() => $("#rejectReason").focus(), 50);
      return;
    }
    if (action === "delete") {
      if (!window.confirm(`Hapus project "${detailAct.dataset.name || ""}"? Tindakan ini tidak bisa dibatalkan.`)) return;
      detailAct.disabled = true;
      const { error } = await sb().from("projects").delete().eq("id", id);
      if (error) { detailAct.disabled = false; toast("Gagal menghapus: " + error.message); return; }
      state.publicLoaded = false;
      toast("Project dihapus.");
      navigate("/admin");
      return;
    }
    if (action === "approve") {
      detailAct.disabled = true;
      const { error } = await sb().from("projects").update({ status: "Terbit" }).eq("id", id);
      if (error) { detailAct.disabled = false; toast("Gagal menyetujui: " + error.message); return; }
      state.publicLoaded = false;
      toast("Project diterbitkan.");
      await renderRoute();
      return;
    }
  }
  const row = e.target.closest("tr[data-project-slug]");
  if (row && !e.target.closest("a, button")) {
    navigate("/projects/" + encodeURIComponent(row.dataset.projectSlug));
  }
});

/* ---------- Form submission / edit + upload ---------- */
function revokeObjectUrls() {
  state.objectUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
  state.objectUrls = [];
}
function newObjectUrl(file) {
  const u = URL.createObjectURL(file);
  state.objectUrls.push(u);
  return u;
}
function resetSubmitForm() {
  const form = $("#submitForm");
  form.reset();
  state.editing = null;
  state.formMedia = { thumbnail: null, screenshots: [], videoFileUrl: null };
  revokeObjectUrls();
  clearMsg("submitMsg");
  const existing = $("#existingShots");
  if (existing) existing.innerHTML = "";
}
function effectiveThumb() {
  const file = $("#subThumbFile")?.files?.[0];
  if (file) return newObjectUrl(file);
  return state.formMedia.thumbnail;
}
function effectiveScreenshots() {
  const list = [...state.formMedia.screenshots];
  const files = [...($("#subShotsFiles")?.files || [])];
  files.forEach(f => list.push(newObjectUrl(f)));
  return list;
}
function effectiveVideoPreview() {
  const file = $("#subVideoFile")?.files?.[0];
  if (file) return { type: "file", src: newObjectUrl(file) };
  const yt = ytId($("#subVideoYt")?.value);
  if (yt) return { type: "youtube", src: `https://i.ytimg.com/vi/${encodeURIComponent(yt)}/hqdefault.jpg` };
  if (state.formMedia.videoFileUrl) return { type: "file", src: state.formMedia.videoFileUrl };
  return null;
}
function renderExistingShots() {
  const box = $("#existingShots");
  if (!box) return;
  const shots = state.formMedia.screenshots;
  box.innerHTML = shots.length ? shots.map((src, i) => `
    <div class="shot-item"><img src="${esc(mediaSrc(src))}" alt="Screenshot tersimpan ${i + 1}">
    <button type="button" data-remove-shot="${i}" aria-label="Hapus screenshot ${i + 1}">×</button></div>`).join("") : "";
}
function updateSubmitPreview() {
  const box = $("#submitPreview");
  if (!box) return;
  const preview = {
    name: $("#subName").value.trim() || "Nama project",
    category: $("#subCategory").value || "Kategori",
    progress_status: $("#subProgress").value || "Status",
    description: $("#subDesc").value.trim() || "Deskripsi project akan tampil di sini.",
    tags: splitList($("#subTag").value),
    team_members: splitList($("#subTeam").value),
    thumbnail_url: effectiveThumb(),
  };
  const shots = effectiveScreenshots();
  const video = effectiveVideoPreview();
  box.innerHTML = `
    ${cardMiniHTML(preview)}
    <div class="meta-preview" style="margin-top:12px">
      <span><strong>Tim:</strong> ${esc(preview.team_members.join(", ") || state.user?.name || "—")}</span>
      <span><strong>Screenshot:</strong> ${shots.length} gambar</span>
      <span><strong>Video:</strong> ${video ? (video.type === "youtube" ? "YouTube" : "File video") : "Belum ada"}</span>
    </div>
    ${shots.length ? `<div class="shot-manager">${shots.slice(0, 4).map((src, i) => `<div class="shot-item"><img src="${esc(mediaSrc(src))}" alt="Pratinjau screenshot ${i + 1}"></div>`).join("")}</div>` : ""}
    ${video?.type === "file" ? `<video class="detail-video" style="margin-top:10px" src="${esc(mediaSrc(video.src))}" controls preload="metadata"></video>` : ""}`;
}
function cardMiniHTML(p) {
  return `<article class="card">
    ${thumbHTML(p)}
    <div class="tag-row"><span class="tag">${esc(p.category)}</span><span class="tag ${p.progress_status === "In Progress" ? "tag-progress" : ""}">${esc(p.progress_status)}</span></div>
    <h2 style="font-size:22px">${esc(p.name)}</h2>
    <p class="desc">${esc(p.description)}</p>
    <div class="tag-row">${(p.tags || []).slice(0, 5).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
  </article>`;
}
async function renderSubmit(editId, token) {
  resetSubmitForm();
  const form = $("#submitForm");
  const title = $("#submitTitle"), lead = $("#submitLead"), btn = $("#submitBtn");
  if (editId) {
    if (!isUuid(editId)) { showView("notfound"); setTitle("Halaman tidak ditemukan"); return; }
    const { data, error } = await sb().from("projects").select("*").eq("id", editId).maybeSingle();
    if (token !== state.renderToken) return;
    if (error) throw error;
    if (!data || (data.owner_id !== state.user.id && !isAdmin())) {
      showView("notfound"); setTitle("Halaman tidak ditemukan"); return;
    }
    state.editing = data;
    state.formMedia = {
      thumbnail: data.thumbnail_url || null,
      screenshots: Array.isArray(data.screenshot_urls) ? [...data.screenshot_urls] : [],
      videoFileUrl: data.video_file_url || null,
    };
    title.textContent = "Edit project";
    lead.textContent = "Perbaiki data project. Setelah disimpan, project dikirim ulang untuk ditinjau admin.";
    btn.textContent = "Simpan & kirim ulang →";
    $("#subName").value = data.name || "";
    $("#subCategory").value = data.category || "";
    $("#subProgress").value = data.progress_status || "";
    $("#subDesc").value = data.description || "";
    $("#subTag").value = (data.tags || []).join(", ");
    $("#subTeam").value = (data.team_members || []).join(", ");
    $("#subDemo").value = data.demo_url || "";
    $("#subRepo").value = data.repo_url || "";
    $("#subExtra").value = data.extra_url || "";
    $("#subVideoYt").value = data.video_url || "";
    $("#thumbNote").textContent = data.thumbnail_url
      ? `Thumbnail saat ini: ${data.thumbnail_url}. Upload gambar baru untuk mengganti.`
      : "Format JPG, PNG, WebP, atau GIF maksimal 5 MB.";
    $("#videoNote").textContent = data.video_file_url
      ? `Video saat ini: ${data.video_file_url}. Upload baru untuk mengganti.`
      : "Format MP4, WebM, atau MOV maksimal 50 MB.";
  } else {
    title.textContent = "Submit project";
    lead.textContent = "Masukkan informasi karya yang akan ditinjau sebelum dipublikasikan.";
    btn.textContent = "Kirim untuk ditinjau →";
    $("#thumbNote").textContent = "Format JPG, PNG, WebP, atau GIF maksimal 5 MB.";
    $("#videoNote").textContent = "Format MP4, WebM, atau MOV maksimal 50 MB.";
  }
  renderExistingShots();
  updateSubmitPreview();
}
function validateMediaFile(file, bucket) {
  if (!file) return "";
  if (bucket === "project-images") {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return "Format gambar harus JPG, PNG, WebP, atau GIF.";
    if (file.size > 5 * 1024 * 1024) return "Ukuran gambar maksimal 5 MB.";
  } else if (bucket === "project-videos") {
    if (!/^video\/(mp4|webm|quicktime)$/.test(file.type)) return "Format video harus MP4, WebM, atau MOV.";
    if (file.size > 50 * 1024 * 1024) return "Ukuran video maksimal 50 MB.";
  }
  return "";
}
async function uploadMedia(file, bucket) {
  const err = validateMediaFile(file, bucket);
  if (err) throw new Error(err);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const path = `${state.user.id}/${crypto.randomUUID()}-${safeName}`;
  const { error } = await sb().storage.from(bucket).upload(path, file, {
    cacheControl: "3600", upsert: false, contentType: file.type,
  });
  if (error) throw new Error("Upload gagal: " + error.message);
  const { data } = sb().storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
document.addEventListener("click", e => {
  const rm = e.target.closest("[data-remove-shot]");
  if (!rm) return;
  const i = Number(rm.dataset.removeShot);
  if (Number.isInteger(i)) {
    state.formMedia.screenshots.splice(i, 1);
    renderExistingShots();
    updateSubmitPreview();
  }
});
const submitFormEl = $("#submitForm");
submitFormEl.addEventListener("input", e => {
  if (e.target.type === "file") return;
  revokeObjectUrls();
  updateSubmitPreview();
});
submitFormEl.addEventListener("change", e => {
  if (e.target.type === "file") { revokeObjectUrls(); updateSubmitPreview(); }
});
submitFormEl.addEventListener("submit", async e => {
  e.preventDefault();
  if (!state.user) { navigate("/login"); return; }
  clearMsg("submitMsg");
  const name = $("#subName").value.trim();
  const category = $("#subCategory").value;
  const progress = $("#subProgress").value;
  const description = $("#subDesc").value.trim();
  const demo = $("#subDemo").value.trim();
  const repo = $("#subRepo").value.trim();
  const extra = $("#subExtra").value.trim();
  const yt = $("#subVideoYt").value.trim();
  if (!name || !category || !progress || !description || !demo) {
    setMsg("submitMsg", "Lengkapi field wajib (*) sebelum mengirim.", false); return;
  }
  if (!safeUrl(demo)) { setMsg("submitMsg", "Link demo tidak valid. Gunakan URL http/https.", false); return; }
  for (const [label, val] of [["repositori", repo], ["link tambahan", extra], ["YouTube", yt]]) {
    if (val && !safeUrl(val)) { setMsg("submitMsg", `Link ${label} tidak valid. Gunakan URL http/https.`, false); return; }
  }
  const thumbFile = $("#subThumbFile").files[0] || null;
  const shotFiles = [...$("#subShotsFiles").files];
  const videoFile = $("#subVideoFile").files[0] || null;
  for (const f of [thumbFile, ...shotFiles]) {
    const err = validateMediaFile(f, "project-images");
    if (err) { setMsg("submitMsg", err, false); return; }
  }
  if (videoFile) {
    const err = validateMediaFile(videoFile, "project-videos");
    if (err) { setMsg("submitMsg", err, false); return; }
  }
  const btn = $("#submitBtn");
  btn.disabled = true;
  try {
    setMsg("submitMsg", "Mengunggah media dan menyimpan project…", true);
    let thumbnailUrl = state.formMedia.thumbnail || null;
    if (thumbFile) thumbnailUrl = await uploadMedia(thumbFile, "project-images");

    const shots = [...state.formMedia.screenshots];
    for (const f of shotFiles) shots.push(await uploadMedia(f, "project-images"));

    let videoFileUrl = state.formMedia.videoFileUrl || null;
    if (videoFile) videoFileUrl = await uploadMedia(videoFile, "project-videos");

    const team = splitList($("#subTeam").value);
    const payload = {
      name,
      category,
      progress_status: progress,
      description,
      tags: splitList($("#subTag").value),
      team_members: team.length ? team : [state.user.name],
      demo_url: demo,
      repo_url: repo || null,
      extra_url: extra || null,
      thumbnail_url: thumbnailUrl,
      screenshot_urls: shots,
      video_url: yt || null,
      video_file_url: videoFileUrl,
    };
    if (state.editing) {
      const { error } = await sb().from("projects").update(payload).eq("id", state.editing.id);
      if (error) throw error;
    } else {
      const slug = `${slugify(name)}-${Math.random().toString(36).slice(2, 7)}`;
      const { error } = await sb().from("projects").insert({
        ...payload, owner_id: state.user.id, slug, status: "Menunggu review",
      });
      if (error) throw error;
    }
    state.publicLoaded = false;
    setMsg("submitMsg", state.editing ? "Perubahan tersimpan dan dikirim ulang untuk ditinjau admin." : "Project terkirim dan menunggu review admin.", true);
    toast(state.editing ? "Project dikirim ulang." : "Project berhasil dikirim.");
    setTimeout(() => navigate("/my-projects"), 700);
  } catch (err) {
    console.error(err);
    setMsg("submitMsg", err.message || "Gagal menyimpan project.", false);
  } finally {
    btn.disabled = false;
  }
});

/* ---------- Halaman informasi statis ---------- */
const INFO_PAGES = {
  about: {
    eyebrow: "Tentang",
    title: "Tentang Showcase Project",
    body: `<p>Showcase Project adalah galeri karya mahasiswa School of Computer Science Software Engineering, BINUS University. Mahasiswa mengirim project, admin meninjau, lalu project yang disetujui tampil di galeri publik.</p>
    <h2>Alur pengajuan</h2>
    <ol class="steps"><li>Mahasiswa membuat akun dan memverifikasi NIM.</li><li>Mahasiswa mengisi form project lengkap dengan thumbnail, screenshot, video, dan tautan demo.</li><li>Admin meninjau dan menerbitkan atau meminta revisi dengan alasan yang jelas.</li><li>Project yang diterbitkan bisa dilihat publik berdasarkan kategori Game, Website, App, dan Other.</li></ol>`,
  },
  privacy: {
    eyebrow: "Privasi",
    title: "Kebijakan privasi singkat",
    body: `<p>Email dan NIM hanya dapat dibaca oleh pemilik akun dan admin. Profil publik hanya menampilkan nama, program studi, angkatan, dan tanggal bergabung.</p>
    <p>Semua data disimpan di Supabase dengan Row Level Security. File gambar dan video project disimpan di Supabase Storage dan dapat diakses publik setelah project terbit.</p>`,
  },
  guide: {
    eyebrow: "Panduan",
    title: "Panduan pengajuan & moderasi",
    body: `<h2>Untuk mahasiswa</h2><ul class="checklist"><li>Lengkapi nama, kategori, status pengerjaan, dan deskripsi project.</li><li>Unggah thumbnail dan screenshot project ke Supabase Storage.</li><li>Tambahkan video demo lewat link YouTube atau upload video langsung.</li><li>Jika project diminta revisi, buka Project saya, baca alasan revisi, lalu perbaiki dan kirim ulang.</li></ul>
    <h2>Untuk admin</h2><ul class="checklist"><li>Buka Dashboard admin lalu klik project untuk membuka halaman detailnya.</li><li>Dari halaman detail, setujui project atau minta revisi dengan alasan.</li><li>Alasan revisi wajib diisi lewat kotak dialog sebelum dikirim.</li><li>Semua tindakan moderasi tercatat di audit log.</li></ul>`,
  },
};
function renderInfo(slug) {
  const page = INFO_PAGES[slug] || INFO_PAGES.about;
  setTitle(page.title);
  $("#infoContent").innerHTML = `<p class="eyebrow">${esc(page.eyebrow)}</p><h1>${esc(page.title)}</h1><div class="form-panel" style="margin-top:14px">${page.body}</div>`;
}

/* ---------- Login / registrasi / reset / logout ---------- */
const DEMO_DISPLAY = [
  { label: "Admin / Moderator", email: "admin@showcase.ac.id", password: "Admin#CSSE26" },
  { label: "Mahasiswa demo — Nadia Putri", email: "demo@showcase.ac.id", password: "Demo#CSSE26" },
];
function renderDemoAccounts() {
  const box = $("#demoAccounts");
  if (!box) return;
  if (!auth.demoAccountsEnabled || !auth.configured) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<strong>Akun test (Supabase Auth)</strong>` + DEMO_DISPLAY.map((d, i) => `
    <div class="demo-row"><span>${esc(d.label)}<br><code>${esc(d.email)} · ${esc(d.password)}</code></span>
    <button type="button" class="btn btn-ghost" data-demo-login="${i}">Masuk</button></div>`).join("");
  $$("[data-demo-login]", box).forEach(btn => btn.addEventListener("click", async () => {
    const d = DEMO_DISPLAY[Number(btn.dataset.demoLogin)];
    $("#loginEmail").value = d.email;
    $("#loginPassword").value = d.password;
    await doLogin(d.email, d.password);
  }));
}
async function doLogin(email, password) {
  clearMsg("loginMsg");
  if (!validEmail(email) || !password) { setMsg("loginMsg", "Isi email dan kata sandi dengan benar.", false); return false; }
  const btn = $("#loginForm button[type=submit]");
  if (btn) btn.disabled = true;
  const res = await auth.signIn(email, password);
  if (btn) btn.disabled = false;
  if (!res.ok) { setMsg("loginMsg", res.error || "Gagal masuk.", false); return false; }
  state.user = res.user;
  renderChrome();
  toast("Selamat datang, " + res.user.name.split(" ")[0] + ".");
  if (res.user.role === "admin") navigate("/admin");
  else if (!res.user.nim) navigate("/verify");
  else navigate("/my-projects");
  return true;
}
$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  await doLogin($("#loginEmail").value.trim(), $("#loginPassword").value);
});
$("#toggleLoginPassword").addEventListener("click", e => {
  const input = $("#loginPassword"), show = input.type === "password";
  input.type = show ? "text" : "password";
  e.currentTarget.setAttribute("aria-pressed", String(show));
  e.currentTarget.setAttribute("aria-label", show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
});
$("#forgotLink").addEventListener("click", async () => {
  const email = $("#loginEmail").value.trim();
  if (!validEmail(email)) {
    setMsg("loginMsg", "Isi email terlebih dahulu untuk menerima tautan reset.", false);
    $("#loginEmail").focus();
    return;
  }
  setMsg("loginMsg", "Mengirim tautan reset…", true);
  const res = await auth.resetPassword(email);
  if (!res.ok) { setMsg("loginMsg", res.error || "Gagal mengirim tautan reset.", false); return; }
  setMsg("loginMsg", "Jika email terdaftar, tautan reset sudah dikirim lewat email oleh Supabase.", true);
});
async function handleGoogle(msgId) {
  const res = await auth.signInWithGoogle();
  if (res?.ok) return;
  setMsg(msgId, res?.error || "Login Google belum tersedia.", false);
}
$("#googleLoginBtn").addEventListener("click", () => handleGoogle("loginMsg"));
$("#googleRegisterBtn").addEventListener("click", () => handleGoogle("registerMsg"));

$("#registerForm").addEventListener("submit", async e => {
  e.preventDefault();
  clearMsg("registerMsg");
  const name = $("#regName").value.trim();
  const email = $("#regEmail").value.trim();
  const pw = $("#regPassword").value, pw2 = $("#regPassword2").value;
  if (!name || !validEmail(email)) { setMsg("registerMsg", "Isi nama lengkap dan email kampus yang valid.", false); return; }
  if (pw.length < 8) { setMsg("registerMsg", "Kata sandi minimal 8 karakter.", false); return; }
  if (pw !== pw2) { setMsg("registerMsg", "Ulangi kata sandi belum sama.", false); return; }
  const btn = $("#registerSubmitBtn");
  btn.disabled = true;
  const res = await auth.signUp(name, email, pw);
  btn.disabled = false;
  if (!res.ok) { setMsg("registerMsg", res.error || "Gagal mendaftar.", false); return; }
  if (res.needsEmail) {
    setMsg("registerMsg", "Akun dibuat. Cek inbox email kampus untuk konfirmasi, lalu masuk.", true);
    return;
  }
  state.user = res.user;
  renderChrome();
  toast("Akun dibuat. Lanjut verifikasi NIM.");
  navigate("/verify");
});

$("#resetForm").addEventListener("submit", async e => {
  e.preventDefault();
  clearMsg("resetMsg");
  const pw = $("#newPassword").value, pw2 = $("#newPassword2").value;
  if (pw.length < 8) { setMsg("resetMsg", "Kata sandi minimal 8 karakter.", false); return; }
  if (pw !== pw2) { setMsg("resetMsg", "Ulangi kata sandi belum sama.", false); return; }
  const res = await auth.updatePassword(pw);
  if (!res.ok) { setMsg("resetMsg", res.error || "Gagal menyimpan kata sandi.", false); return; }
  setMsg("resetMsg", "Kata sandi berhasil diperbarui.", true);
  toast("Kata sandi diperbarui.");
  const u = await auth.restoreSession();
  if (u) { state.user = u; renderChrome(); }
  setTimeout(() => navigate(state.user ? (isAdmin() ? "/admin" : "/my-projects") : "/login"), 700);
});

/* ---------- Modal logout ---------- */
const logoutModal = $("#logoutModal");
function openLogout() { logoutModal.hidden = false; $("#logoutCancel").focus(); }
function closeLogout() { logoutModal.hidden = true; }
$("#logoutBtn").addEventListener("click", openLogout);
$("#logoutCancel").addEventListener("click", closeLogout);
logoutModal.addEventListener("click", e => { if (e.target === logoutModal) closeLogout(); });
$("#logoutConfirm").addEventListener("click", async () => {
  closeLogout();
  await auth.signOut();
  state.user = null;
  closeRejectModal();
  renderChrome();
  toast("Kamu sudah keluar.");
  navigate("/");
});
/* ---------- Lightbox gambar + zoom ---------- */
const lightbox = $("#lightbox");
const lightboxImg = $("#lightboxImg");
const lightboxState = { scale: 1, x: 0, y: 0, dragging: false, startX: 0, startY: 0 };
function applyLightboxTransform() {
  lightboxImg.style.transform = `translate(${lightboxState.x}px, ${lightboxState.y}px) scale(${lightboxState.scale})`;
  $("#lightboxZoomLabel").textContent = `${Math.round(lightboxState.scale * 100)}%`;
  lightboxImg.classList.toggle("zoomed", lightboxState.scale > 1);
  lightboxImg.classList.toggle("dragging", lightboxState.dragging);
}
function resetLightboxTransform() {
  lightboxState.scale = 1; lightboxState.x = 0; lightboxState.y = 0;
  applyLightboxTransform();
}
function setLightboxScale(next) {
  const clamped = Math.min(5, Math.max(1, next));
  if (clamped === 1) { lightboxState.x = 0; lightboxState.y = 0; }
  lightboxState.scale = clamped;
  applyLightboxTransform();
}
function openLightbox(src, alt) {
  if (!src) return;
  lightboxImg.src = src;
  lightboxImg.alt = alt || "Pratinjau gambar";
  resetLightboxTransform();
  lightbox.hidden = false;
  document.body.classList.add("lightbox-open");
  $("#lightboxClose").focus();
}
function closeLightbox() {
  if (!lightbox || lightbox.hidden) return;
  lightbox.hidden = true;
  lightboxImg.removeAttribute("src");
  document.body.classList.remove("lightbox-open");
  resetLightboxTransform();
}
$("#lightboxZoomIn").addEventListener("click", () => setLightboxScale(lightboxState.scale + 0.5));
$("#lightboxZoomOut").addEventListener("click", () => setLightboxScale(lightboxState.scale - 0.5));
$("#lightboxReset").addEventListener("click", resetLightboxTransform);
$("#lightboxClose").addEventListener("click", closeLightbox);
lightbox.addEventListener("click", e => { if (e.target === lightbox) closeLightbox(); });
lightbox.addEventListener("wheel", e => {
  e.preventDefault();
  setLightboxScale(lightboxState.scale + (e.deltaY < 0 ? 0.25 : -0.25));
}, { passive: false });
lightboxImg.addEventListener("dblclick", e => {
  e.preventDefault();
  setLightboxScale(lightboxState.scale > 1 ? 1 : 2);
});
lightboxImg.addEventListener("pointerdown", e => {
  if (lightboxState.scale <= 1) return;
  lightboxState.dragging = true;
  lightboxState.startX = e.clientX - lightboxState.x;
  lightboxState.startY = e.clientY - lightboxState.y;
  try { lightboxImg.setPointerCapture(e.pointerId); } catch (err) {}
  e.preventDefault();
  applyLightboxTransform();
});
lightboxImg.addEventListener("pointermove", e => {
  if (!lightboxState.dragging) return;
  lightboxState.x = e.clientX - lightboxState.startX;
  lightboxState.y = e.clientY - lightboxState.startY;
  applyLightboxTransform();
});
function endLightboxDrag() {
  if (!lightboxState.dragging) return;
  lightboxState.dragging = false;
  applyLightboxTransform();
}
lightboxImg.addEventListener("pointerup", endLightboxDrag);
lightboxImg.addEventListener("pointercancel", endLightboxDrag);

document.addEventListener("click", e => {
  const btn = e.target.closest('[data-action="logout"]');
  if (btn) { closeMobileMenu(); openLogout(); }
  if (e.target.closest("#mobileMenu a")) closeMobileMenu();
  const yt = e.target.closest("[data-yt]");
  if (yt) {
    const id = yt.dataset.yt;
    yt.outerHTML = `<iframe class="video-frame" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1" title="Video demo" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  }
  const shot = e.target.closest("[data-lightbox-src]");
  if (shot) {
    e.preventDefault();
    openLightbox(shot.dataset.lightboxSrc, shot.dataset.lightboxAlt);
  }
});

/* ---------- Init ---------- */
async function init() {
  syncThemeLabel();
  if (!auth.googleEnabled) {
    $("#googleLoginBtn").hidden = true;
    $("#googleRegisterBtn").hidden = true;
    $$(".auth-divider").forEach(el => { el.hidden = true; });
  }
  renderDemoAccounts();

  const hadReset = new URLSearchParams(location.search).has("reset");
  const hadAuthHash = /access_token=|error_description=|type=recovery/.test(location.hash);

  let restored = null;
  try { restored = await auth.restoreSession(); } catch (e) { console.error(e); }
  state.user = restored;
  renderChrome();

  if (hadReset) {
    history.replaceState(null, "", location.pathname + "#/reset-password");
    await renderRoute();
  } else if (hadAuthHash) {
    history.replaceState(null, "", location.pathname + (restored ? `#/${restored.role === "admin" ? "admin" : "my-projects"}` : "#/login"));
    await renderRoute();
  } else {
    await renderRoute();
  }

  auth.onAuthStateChange((user, event) => {
    if (event === "SIGNED_OUT") return;
    const changed = !state.user || state.user.id !== user.id;
    state.user = user;
    renderChrome();
    if (changed && (state.route.name === "login" || state.route.name === "register")) {
      navigate(user.role === "admin" ? "/admin" : (!user.nim ? "/verify" : "/my-projects"));
    }
  });

  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("theme-ready")));
}
init();
