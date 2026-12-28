/* Showcase Project-CSSE — vanilla JS
   Data teks/warna diambil dari frame Figma 16:3–16:3076, 21:136–21:162, 23:827–23:3098 */
"use strict";

const PROJECTS = [
  { id:"campusloop", name:"CampusLoop", kind:"Web App", previewClass:"preview-blue",
    kindLabel:"WEB APP  /  PROJECT PREVIEW", featured:true,
    desc:"Reservasi ruang belajar kampus tanpa antre.", creator:"Nadia Putri",
    stats:[["Ruang A","Tersedia"],["Ruang B","Terisi"]],
    tags:["Web App","React","Supabase"], verified:true,
    meta:{program:"Software Engineering · Angkatan 27", published:"18 Nov 2027"},
    links:{Demo:"campusloop.example/demo",Repositori:"github.com/nadiaputri/campusloop","Video YouTube":"Demo CampusLoop · 2:41"} },
  { id:"ruangakses", name:"RuangAkses", kind:"Mobile", previewClass:"preview-green",
    kindLabel:"MOBILE  /  PROJECT PREVIEW", featured:false,
    desc:"Panduan rute dan fasilitas kampus yang aksesibel.", creator:"Rafi Mahendra",
    stats:[["Rute A","Akses lift"],["Rute B","Akses ramp"]],
    tags:["Mobile"], verified:true,
    meta:{program:"Software Engineering"}, links:{Demo:"ruangakses.example/demo"} },
  { id:"datakantin", name:"DataKantin", kind:"Data", previewClass:"preview-amber",
    kindLabel:"DATA  /  PROJECT PREVIEW", featured:false,
    desc:"Dashboard untuk memantau sisa makanan kantin.", creator:"Maya Pratama",
    stats:[["Hari ini","12 kg"],["Minggu ini","71 kg"]],
    tags:["Data"], verified:true,
    meta:{program:"Software Engineering"}, links:{Demo:"datakantin.example/dashboard"} },
];

const SUBMISSIONS = [
  { project:"LabSlot", creator:"Nadia Putri", category:"Web App", date:"20 Nov 2027", status:"Menunggu review",
    desc:"Reservasi sesi praktikum laboratorium kampus." },
  { project:"StudioMap", creator:"Nadia Putri", category:"Mobile", date:"19 Nov 2027", status:"Perlu revisi",
    desc:"Peta ruang studio dan akses fasilitas kampus." },
  { project:"CampusLoop", creator:"Nadia Putri", category:"Web App", date:"17 Nov 2027", status:"Terbit",
    desc:"Reservasi ruang belajar kampus tanpa antre." },
];

const FOOTERS = {
  publik:{ tagline:"Jelajahi karya Software Engineering yang sudah terbit.", access:"Akses publik",
    c1t:"Eksplorasi", c1:[["Jelajahi","home"],["Masuk","login"],["Daftar","register"]],
    c2t:"Informasi", c2:[["Tentang showcase","home"],["Privasi","home"]] },
  mahasiswa:{ tagline:"Kirim karya dan pantau status pengajuan dari satu tempat.", access:"Akses akun mahasiswa",
    c1t:"Ruang mahasiswa", c1:[["Submit project","submit"],["Profil","profile"]],
    c2t:"Dukungan", c2:[["Panduan pengajuan","submit"],["Bantuan akun","profile"]] },
  admin:{ tagline:"Kelola pengajuan sebelum karya tampil di galeri publik.", access:"Akses khusus admin",
    c1t:"Area admin", c1:[["Dashboard","admin"],["Antrean moderasi","admin"],["Lihat showcase","home"]],
    c2t:"Dukungan", c2:[["Panduan moderasi","admin"],["Bantuan admin","admin"]] },
};

/* Isi menu persis frame Menu Publik/Mahasiswa/Admin (23:827, 23:1282, 23:1737) */
const MENUS = {
  publik:[["Jelajahi","home"],["Masuk","login"],["Daftar","register"]],
  mahasiswa:[["Jelajahi","home"],["Project saya","myprojects"],["Submit project","submit"],["Profil","profile"]],
  admin:[["Dashboard","admin"],["Antrean moderasi","admin"]],
};

const state = { role:"publik", user:null, filter:"Semua", selectedReview:0, reviewOpen:true, pendingName:"" };
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];

/* ---------- Tema: toggle manual tersimpan, default prefers-color-scheme ---------- */
const THEME_KEY = "csse-theme";
function syncThemeLabel(){
  const dark = document.documentElement.dataset.theme === "dark";
  $("#themeToggleLabel").textContent = dark ? "Tema terang" : "Tema gelap";
  $("#themeToggle").setAttribute("aria-label", dark ? "Ganti ke tema terang" : "Ganti ke tema gelap");
}
$("#themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch(e){}
  syncThemeLabel();
});
window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", e => {
  let stored = null; try { stored = localStorage.getItem(THEME_KEY); } catch(err){}
  if (!stored) {
    const t = e.matches ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    document.documentElement.style.colorScheme = t;
    syncThemeLabel();
  }
});

/* ---------- Navigasi SPA ---------- */
const GUARDS = { myprojects:["mahasiswa","admin"], submit:["mahasiswa","admin"], admin:["admin"] };
function showView(name){
  if (GUARDS[name] && !GUARDS[name].includes(state.role)) { showView("login"); return; }
  $$(".view").forEach(v => v.hidden = v.dataset.view !== name);
  window.scrollTo({top:0});
  closeMenu();
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-nav]");
  if (t) { e.preventDefault(); showView(t.dataset.nav); }
});

/* ---------- Peran, menu, footer ---------- */
function setRole(role, user){
  state.role = role; state.user = user;
  document.documentElement.dataset.role = role;
  $(".auth-guest").hidden = role !== "publik";
  $(".auth-user").hidden = role === "publik";
  $("#menuBtnLabel").textContent = role === "publik" ? "Menu Publik" : role === "mahasiswa" ? "Menu Mahasiswa" : "Menu Admin";
  if (user) {
    $("#userChipName").textContent = user.name;
    $("#userChipRole").textContent = user.roleLabel || (role === "admin" ? "Moderator" : "Mahasiswa");
    const avatar = $("#userAvatar");
    if (user.avatarUrl) { avatar.src = user.avatarUrl; avatar.hidden = false; } else { avatar.hidden = true; avatar.removeAttribute("src"); }
    $("#mhsGreetingName").textContent = user.name.split(" ")[0];
  }
  const roleTitle = role === "publik" ? "Publik" : role === "mahasiswa" ? "Mahasiswa" : "Admin";
  $("#dropdownUser").innerHTML =
    `<div class="dropdown-head"><strong>${roleTitle}</strong><button type="button" id="menuClose">Tutup</button></div>` +
    (user ? `<div class="who">${user.name} · ${user.roleLabel || ""}</div>` : "");
  $("#menuClose")?.addEventListener("click", closeMenu);
  $("#dropdownLinks").innerHTML = MENUS[role].map(([label,view]) =>
    `<a href="#" data-nav="${view}">${label}</a>`).join("") +
    (role !== "publik" ? `<button type="button" id="menuLogout">Keluar</button>` : "");
  $("#menuLogout")?.addEventListener("click", openLogout);
  const f = FOOTERS[role];
  $("#footerTagline").textContent = f.tagline;
  $("#footerAccess").textContent = f.access;
  $("#footerCol1Title").textContent = f.c1t;
  $("#footerCol2Title").textContent = f.c2t;
  $("#footerCol1Links").innerHTML = f.c1.map(([l,v]) => `<a href="#" data-nav="${v}">${l}</a>`).join("");
  $("#footerCol2Links").innerHTML = f.c2.map(([l,v]) => `<a href="#" data-nav="${v}">${l}</a>`).join("");
}
const menuBtn = $("#menuBtn"), roleMenu = $("#roleMenu");
function closeMenu(){ roleMenu.hidden = true; menuBtn.setAttribute("aria-expanded","false"); }
menuBtn.addEventListener("click", e => {
  e.stopPropagation();
  roleMenu.hidden = !roleMenu.hidden;
  menuBtn.setAttribute("aria-expanded", String(!roleMenu.hidden));
});
document.addEventListener("click", e => { if (!roleMenu.hidden && !e.target.closest(".menu-wrap")) closeMenu(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") { closeMenu(); closeLogout(); } });

/* ---------- Kartu project + filter ---------- */
function previewHTML(p){
  return `<div class="preview ${p.previewClass}">
    <p class="preview-kind">${p.kindLabel}</p>
    <div class="preview-mock">
      <div class="preview-mock-head"><strong>${p.name}</strong><span class="preview-dots">● ● ●</span></div>
      <div class="preview-stats">${p.stats.map(([a,b]) => `<div class="preview-stat"><small>${a}</small><span>${b}</span></div>`).join("")}</div>
    </div></div>`;
}
function renderCards(){
  const list = PROJECTS.filter(p => state.filter === "Semua" || p.kind === state.filter);
  $("#projectCount").textContent = `${list.length} project`;
  $("#projectCards").innerHTML = list.map(p => `
    <article class="card">
      ${previewHTML(p)}
      <div class="tag-row"><span class="tag">${p.kind}</span>${p.featured ? `<span class="tag tag-featured">Unggulan</span>` : ""}</div>
      <h2>${p.name}</h2><p class="desc">${p.desc}</p>
      <div class="card-sep"></div>
      <div class="card-foot">
        <button class="creator" data-profile="${p.creator}">${p.creator}</button>
        <button class="link-arrow" data-detail="${p.id}">Lihat detail →</button>
      </div>
    </article>`).join("") || `<p>Belum ada project pada tag ini.</p>`;
}
$$(".chip").forEach(ch => ch.addEventListener("click", () => {
  state.filter = ch.dataset.filter;
  $$(".chip").forEach(c => c.classList.toggle("chip-active", c === ch));
  renderCards();
}));
document.addEventListener("click", e => {
  const d = e.target.closest("[data-detail]"); if (d) { renderDetail(d.dataset.detail); showView("detail"); }
  const pr = e.target.closest("[data-profile]"); if (pr) { renderProfile(pr.dataset.profile); showView("profile"); }
});

/* ---------- Detail project (02) ---------- */
function renderDetail(id){
  const p = PROJECTS.find(x => x.id === id) || PROJECTS[0];
  $("#detailContent").innerHTML = `
    <button class="link-arrow back-link" data-nav="home">← Semua project</button>
    <h1>${p.name}</h1><p class="lead">${p.desc}</p>
    <div class="detail-hero">
      <div>
        ${previewHTML(p)}
        <h2>Tentang project</h2>
        <p>${p.desc} Project ini dikembangkan oleh ${p.creator} sebagai karya mahasiswa Software Engineering.</p>
        <div class="tag-row">${p.tags.map(t => `<span class="tag">${t}</span>`).join("")}
        ${p.verified ? `<span class="tag tag-verified">PROJECT TERVERIFIKASI</span>` : ""}</div>
      </div>
      <div class="form-panel"><dl class="meta-list">
        <div><dt>Dibuat oleh</dt><dd><button class="link-arrow" data-profile="${p.creator}">${p.creator} →</button><br>${p.meta.program}</dd></div>
        ${p.meta.published ? `<div><dt>Dipublikasikan</dt><dd>${p.meta.published}</dd></div>` : ""}
        <div><dt>Tautan project</dt><dd>${Object.entries(p.links).map(([k,v]) => `${k}<br><a href="#" onclick="return false">${v}</a>`).join("<br><br>")}</dd></div>
      </dl></div>
    </div>`;
}

/* ---------- Profil mahasiswa (03) ---------- */
function renderProfile(name){
  const mine = PROJECTS.filter(p => p.creator === name);
  const isNadia = name === "Nadia Putri";
  $("#profileContent").innerHTML = `
    <button class="link-arrow back-link" data-nav="home">← Kembali ke showcase</button>
    <p class="eyebrow">Mahasiswa Terverifikasi</p>
    <h1>${name}</h1>
    <dl class="meta-list">
      <div><dt>Program studi</dt><dd>Software Engineering</dd></div>
      ${isNadia ? `<div><dt>Angkatan</dt><dd>27</dd></div><div><dt>Bergabung</dt><dd>8 Sep 2027</dd></div>` : ""}
    </dl>
    <h2 class="section-title">Project ${name.split(" ")[0]} <small>${mine.length} project</small></h2>
    <div class="cards">${mine.map(p => `
      <article class="card">${previewHTML(p)}
        <div class="tag-row"><span class="tag">${p.kind}</span></div>
        <h2>${p.name}</h2><p class="desc">${p.desc}</p><div class="card-sep"></div>
        <div class="card-foot"><span></span><button class="link-arrow" data-detail="${p.id}">Lihat detail →</button></div>
      </article>`).join("")}</div>`;
}

/* ---------- Dashboard mahasiswa (07) & admin (08) ---------- */
const statusClass = s => s === "Terbit" ? "status-terbit" : s === "Perlu revisi" ? "status-revisi" : "status-menunggu";
function renderStudent(){
  const counts = { total:SUBMISSIONS.length, menunggu:0, terbit:0, revisi:0 };
  SUBMISSIONS.forEach(s => { if (s.status === "Menunggu review") counts.menunggu++; else if (s.status === "Terbit") counts.terbit++; else counts.revisi++; });
  $("#mhsStats").innerHTML = [["Total project",counts.total],["Menunggu review",counts.menunggu],["Terbit",counts.terbit],["Perlu revisi",counts.revisi]]
    .map(([l,v]) => `<div class="stat"><small>${l}</small><strong>${v}</strong></div>`).join("");
  $("#mhsTable tbody").innerHTML = SUBMISSIONS.map(s => `<tr>
    <td><strong>${s.project}</strong></td><td>${s.category}</td><td>${s.date}</td>
    <td><span class="pill-status ${statusClass(s.status)}">${s.status}</span></td>
    <td><button class="link-arrow" data-detail="campusloop">Lihat project →</button></td></tr>`).join("");
}
/* Moderasi sesuai komponen Figma (16:5003): baris yang bisa mengembang,
   status teks biru di baris, panel Tinjau dengan tombol kondisional per status. */
function reviewNote(s){
  if (s.status === "Terbit") return "Disetujui. Status pengajuan berubah menjadi Terbit.";
  if (s.status === "Perlu revisi") return "Revisi diminta. Status pengajuan berubah menjadi Perlu revisi.";
  return "Periksa kategori, kesesuaian deskripsi, dan akses ke semua tautan.";
}
function reviewHTML(s){
  const canRevisi = s.status === "Menunggu review" || s.status === "Terbit";
  const canTerbit = s.status === "Menunggu review" || s.status === "Perlu revisi";
  return `
    <div class="page-head">
      <div><h2>Tinjau ${s.project}</h2><p class="desc">${s.desc}</p></div>
      <div class="review-actions">
        ${canRevisi ? `<button class="btn btn-ghost" data-mod="revisi">Minta revisi</button>` : ""}
        ${canTerbit ? `<button class="btn btn-primary" data-mod="terbit">Setujui &amp; terbitkan</button>` : ""}
      </div>
    </div>
    <p class="mod-links">${s.category}  ·  Demo  ·  GitHub  ·  YouTube</p>
    <p class="mod-note">${reviewNote(s)}</p>`;
}
function renderAdmin(){
  $("#adminCount").textContent = `${SUBMISSIONS.length} pengajuan`;
  $("#adminTable tbody").innerHTML = SUBMISSIONS.map((s,i) => {
    const open = state.reviewOpen && state.selectedReview === i;
    return `<tr>
      <td><strong>${s.project}</strong></td><td>${s.creator}</td><td>${s.date}</td>
      <td><span class="status-plain">${s.status}</span></td>
      <td><button class="review-toggle" data-review="${i}" aria-expanded="${open}">${open ? "Tutup ↑" : "Tinjau →"}</button></td></tr>` +
      (open ? `<tr><td colspan="5"><div class="moderation-panel" id="reviewPanel">${reviewHTML(s)}</div></td></tr>` : "");
  }).join("");
  $$("#adminTable [data-mod]").forEach(b => b.addEventListener("click", () => {
    const s = SUBMISSIONS[state.selectedReview];
    s.status = b.dataset.mod === "terbit" ? "Terbit" : "Perlu revisi";
    renderAdmin(); renderStudent();
  }));
}
document.addEventListener("click", e => {
  const r = e.target.closest("[data-review]"); if (!r) return;
  const i = +r.dataset.review;
  if (state.selectedReview === i) state.reviewOpen = !state.reviewOpen;
  else { state.selectedReview = i; state.reviewOpen = true; }
  renderAdmin();
  if (state.reviewOpen) $("#reviewPanel")?.scrollIntoView({behavior:"smooth", block:"nearest"});
});

/* ---------- Modal konfirmasi keluar ---------- */
const logoutModal = $("#logoutModal");
function openLogout(){ logoutModal.hidden = false; $("#logoutCancel").focus(); }
function closeLogout(){ logoutModal.hidden = true; }
$("#logoutBtn").addEventListener("click", openLogout);
$("#logoutCancel").addEventListener("click", closeLogout);
logoutModal.addEventListener("click", e => { if (e.target === logoutModal) closeLogout(); });
$("#logoutConfirm").addEventListener("click", async () => {
  closeLogout();
  await window.CSSEAuth?.signOut();
  setRole("publik", null); showView("home");
});

/* ---------- Form: login / registrasi / verifikasi / submit ---------- */
function setMsg(id, text, ok){ const el = $("#"+id); el.textContent = text; el.className = "form-msg " + (ok ? "success" : "error"); }
$("#toggleLoginPassword").addEventListener("click", e => {
  const input = $("#loginPassword"), show = input.type === "password";
  input.type = show ? "text" : "password";
  e.currentTarget.setAttribute("aria-pressed", String(show));
  e.currentTarget.setAttribute("aria-label", show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
});
$("#forgotLink").addEventListener("click", e => { e.preventDefault(); setMsg("loginMsg", "Tautan reset kata sandi demo dikirim ke email kampus kamu.", true); });

function loginWithUser(user){
  if (!user) return;
  setRole(user.role, user);
  showView(user.role === "admin" ? "admin" : "myprojects");
}
async function doEmailLogin(email, pw, msgId){
  const auth = window.CSSEAuth;
  if (!auth) { setMsg(msgId, "Modul autentikasi belum termuat.", false); return false; }
  if (auth.supabaseConfigured) {
    const sb = await auth.signInWithSupabase(email, pw);
    if (sb?.ok) { loginWithUser(sb.user); return true; }
    if (sb && !sb.ok) { setMsg(msgId, sb.error, false); return false; }
  }
  const local = await auth.verifyLocal(email, pw);
  if (local.ok) { loginWithUser(local.user); return true; }
  setMsg(msgId, local.error, false); return false;
}
$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("#loginEmail").value.trim(), pw = $("#loginPassword").value;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || pw.length < 1) { setMsg("loginMsg", "Isi email dan kata sandi dengan benar.", false); return; }
  await doEmailLogin(email, pw, "loginMsg");
});

/* Login Google (Supabase OAuth) — aktif setelah js/config.js diisi & provider Google
   diaktifkan di Supabase; sebelum itu tombol menjelaskan apa yang perlu disiapkan. */
async function handleGoogle(msgId){
  const res = await window.CSSEAuth?.signInWithGoogle();
  if (res?.ok) return; // browserdialihkan ke Google, lalu kembali membawa sesi
  setMsg(msgId, res?.error || "Login Google belum tersedia.", false);
}
$("#googleLoginBtn").addEventListener("click", () => handleGoogle("loginMsg"));
$("#googleRegisterBtn").addEventListener("click", () => handleGoogle("registerMsg"));

/* Kotak akun test (mode lokal) — kredensialnya sama dengan docs/AUTH-SUPABASE.md.
   Muncul hanya bila demoAccountsEnabled=true di js/config.js. */
const DEMO_DISPLAY = [
  { label:"Admin / Moderator", email:"admin@showcase.ac.id", password:"Admin#CSSE26" },
  { label:"Mahasiswa demo — Nadia Putri", email:"demo@showcase.ac.id", password:"Demo#CSSE26" },
];
function renderDemoAccounts(){
  const box = $("#demoAccounts");
  if (!box || !window.CSSEAuth?.seededAccounts.length) { if (box) box.hidden = true; return; }
  box.innerHTML = `<strong>Akun test (mode demo lokal)</strong>` + DEMO_DISPLAY.map((d,i) => `
    <div class="demo-row"><span>${d.label}<br><code>${d.email} · ${d.password}</code></span>
    <button type="button" class="btn btn-ghost" data-demo-login="${i}">Masuk</button></div>`).join("");
  $$("[data-demo-login]", box).forEach(btn => btn.addEventListener("click", async () => {
    const d = DEMO_DISPLAY[+btn.dataset.demoLogin];
    $("#loginEmail").value = d.email; $("#loginPassword").value = d.password;
    await doEmailLogin(d.email, d.password, "loginMsg");
  }));
}

$("#registerForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("#regName").value.trim(), email = $("#regEmail").value.trim();
  const pw = $("#regPassword").value, pw2 = $("#regPassword2").value;
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setMsg("registerMsg", "Isi nama lengkap dan email kampus yang valid.", false); return; }
  if (pw.length < 8) { setMsg("registerMsg", "Kata sandi minimal 8 karakter.", false); return; }
  if (pw !== pw2) { setMsg("registerMsg", "Ulangi kata sandi belum sama.", false); return; }
  const res = await window.CSSEAuth?.registerLocal(name, email, pw);
  if (res && !res.ok) { setMsg("registerMsg", res.error, false); return; }
  state.pendingName = name; showView("verify");
});
$("#nimInput").addEventListener("input", e => {
  const digits = e.target.value.replace(/\D/g, ""); e.target.value = digits;
  $("#cohortInput").value = digits.length >= 2 ? digits.slice(0,2) : "";
});
$("#verifyForm").addEventListener("submit", e => {
  e.preventDefault();
  const nim = $("#nimInput").value.trim();
  if (nim.length < 4) { setMsg("verifyMsg", "NIM belum lengkap — dua digit pertama dibaca sebagai angkatan.", false); return; }
  if (!$("#ageInput").value.trim() || !$("#semesterInput").value.trim()) { setMsg("verifyMsg", "Isi umur dan semester untuk menyelesaikan verifikasi.", false); return; }
  setRole("mahasiswa", {name: state.pendingName || "Nadia Putri", roleLabel:"Mahasiswa"});
  showView("myprojects");
});
$("#submitForm").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("#subName").value.trim(), cat = $("#subCategory").value, desc = $("#subDesc").value.trim(), demo = $("#subDemo").value.trim();
  if (!name || !cat || !desc || !demo) { setMsg("submitMsg", "Lengkapi field wajib (*) sebelum mengirim.", false); return; }
  SUBMISSIONS.unshift({ project:name, creator: state.user?.name || "Nadia Putri", category:cat,
    date: new Date().toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}), status:"Menunggu review", desc });
  renderStudent(); renderAdmin();
  setMsg("submitMsg", "Project terkirim dan menunggu review admin.", true);
  setTimeout(() => showView("myprojects"), 600);
});

/* ---------- Init ---------- */
syncThemeLabel();
renderDemoAccounts();
const restored = window.CSSEAuth?.restoreSession();
if (restored) setRole(restored.role, restored); else setRole("publik", null);
renderCards(); renderStudent(); renderAdmin();
showView("home");
/* Callback OAuth Google/Supabase: sesi baru → langsung masuk sesuai role profil. */
window.CSSEAuth?.onSupabaseSession(user => loginWithUser(user));
