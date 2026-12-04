/* ===================== SHARED: state, penyimpanan, riwayat, helper, anti-duplikat, router ===================== */
const STORAGE_KEYS = {
  students: "smk_maestro_students",
  history: "smk_maestro_history",
  attendance: "smk_maestro_kehadiran",
  late: "smk_maestro_keterlambatan_logs",
};

const JURUSAN_LIST = [
  { name: "Manejemen Perkantoran", code: "MP", aliases: ["manajemen perkantoran", "mp", "otkp", "mplb"] },
  { name: "Akutansi", code: "AKT", aliases: ["akuntansi", "akt", "ak", "akl"] },
  { name: "Teknik komputer dan jaringan", code: "TKJ", aliases: ["tkj", "teknik komputer jaringan"] },
  { name: "Rekayasa Perangkat Lunak", code: "RPL", aliases: ["rpl"] },
  { name: "Desain Komunikasi Visual", code: "DKV", aliases: ["dkv"] },
  { name: "Farmasi", code: "Farmasi", aliases: ["farmasi", "fm", "farmasi klinis dan komunitas"] },
];

let students = [];
let historyLogs = [];
let attendanceRecords = [];
const PAGES = {};

/* ---------- helper umum ---------- */
function escHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function getTodayISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

let _toastTimer = null;
function showToast(msg) {
  const t = document.getElementById("toast");
  document.getElementById("toast-message").innerText = msg;
  t.classList.remove("hidden");
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => t.classList.add("hidden"), 3200);
}

function getJurusanMeta(v) {
  const key = String(v || "").trim().toLowerCase();
  const found = JURUSAN_LIST.find((j) => j.name.toLowerCase() === key || j.code.toLowerCase() === key || j.aliases.includes(key));
  return found ? { name: found.name, code: found.code } : { name: String(v || "-"), code: String(v || "-") };
}

function normalizeJurusan(raw) {
  const key = String(raw || "").trim().toLowerCase();
  if (!key) return "";
  const found = JURUSAN_LIST.find((j) => j.name.toLowerCase() === key || j.code.toLowerCase() === key || j.aliases.includes(key));
  return found ? found.name : String(raw).trim();
}

function parseKelasInput(raw) {
  const txt = String(raw || "").trim().toUpperCase();
  const m = txt.match(/^(XII|XI|X)\s*[-_./ ]?\s*(\d+)?/);
  if (m) return { kelas: m[1], subkelas: m[2] || "1" };
  return { kelas: txt, subkelas: "1" };
}

/* ---------- anti duplikat (NIS + kombinasi data lain) ---------- */
function _norm(s) { return String(s || "").trim().toLowerCase().replace(/\s+/g, " "); }
function getDuplicateReason(st, list) {
  const arr = Array.isArray(list) ? list : [];
  const byNis = arr.find((x) => _norm(x.id) === _norm(st.id));
  if (byNis) return `NIS ${st.id} sudah terdaftar atas nama ${byNis.nama}`;
  const byData = arr.find((x) =>
    _norm(x.nama) === _norm(st.nama) && _norm(x.angkatan) === _norm(st.angkatan) &&
    _norm(x.jurusan) === _norm(st.jurusan) && _norm(x.jk) === _norm(st.jk));
  if (byData) return `${st.nama} (angkatan ${st.angkatan}, ${getJurusanMeta(st.jurusan).code}) sudah terdaftar dengan NIS ${byData.id}`;
  return null;
}

/* ---------- penyimpanan (localStorage) ---------- */
function _readJSON(key) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}

// Bila kunci baru belum ada, cari data lama di localStorage berdasarkan bentuk datanya.
function _detectLegacy(predicate) {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (Object.values(STORAGE_KEYS).includes(k)) continue;
    const v = _readJSON(k);
    if (Array.isArray(v) && v.length && v[0] && typeof v[0] === "object" && predicate(v[0])) return v;
  }
  return null;
}

function loadFromStorage() {
  let s = _readJSON(STORAGE_KEYS.students);
  if (!Array.isArray(s)) s = _detectLegacy((o) => "nama" in o && "kelas" in o && "jurusan" in o) || [];
  students = s;

  let h = _readJSON(STORAGE_KEYS.history);
  if (!Array.isArray(h)) h = _detectLegacy((o) => "action" in o && "desc" in o) || [];
  historyLogs = h;

  let a = _readJSON(STORAGE_KEYS.attendance);
  if (!Array.isArray(a)) a = _detectLegacy((o) => "studentId" in o && "status" in o && "points" in o) || [];
  attendanceRecords = a;
}

function saveToStorage() { localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(students)); updateTopbarTotal(); persistStudents(students); }
function saveHistoryToStorage() { localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(historyLogs)); persistHistory(historyLogs); }
function saveAttToStorage() { localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(attendanceRecords)); persistAttendance(attendanceRecords); }

function addHistoryLog(action, desc) {
  historyLogs.unshift({ id: Date.now() + Math.floor(Math.random() * 1000), action, desc, time: new Date().toLocaleString("id-ID") });
  if (historyLogs.length > 500) historyLogs.length = 500;
  saveHistoryToStorage();
}

function updateTopbarTotal() {
  const el = document.getElementById("topbar-total-badge");
  if (el) el.innerText = students.length;
}

/* ---------- sidebar ---------- */
function toggleMobileSidebar() {
  document.getElementById("sidebar").classList.toggle("-translate-x-full");
  document.getElementById("sidebar-backdrop").classList.toggle("hidden");
}
function _closeMobileSidebar() {
  document.getElementById("sidebar").classList.add("-translate-x-full");
  document.getElementById("sidebar-backdrop").classList.add("hidden");
}
function _setDropdown(menuId, chevronId, open) {
  document.getElementById(menuId).classList.toggle("hidden", !open);
  document.getElementById(chevronId).classList.toggle("rotate-180", open);
}
function toggleDataSiswaDropdown() {
  const open = document.getElementById("dropdown-data-siswa-menu").classList.contains("hidden");
  _setDropdown("dropdown-data-siswa-menu", "dropdown-chevron", open);
}
function toggleKeterlambatanDropdown() {
  const open = document.getElementById("dropdown-keterlambatan-menu").classList.contains("hidden");
  _setDropdown("dropdown-keterlambatan-menu", "keterlambatan-chevron", open);
}

/* ---------- modal konfirmasi tindakan ---------- */
let _actionCb = null;
let _actionDanger = true;
function openActionConfirmModal(title, desc, cb, danger) {
  _actionCb = typeof cb === "function" ? cb : null;
  _actionDanger = danger !== false;
  document.getElementById("action-confirm-title").innerText = title;
  document.getElementById("action-confirm-desc").innerText = desc;
  const input = document.getElementById("action-confirm-input");
  const btn = document.getElementById("action-confirm-btn");
  const iconWrap = document.getElementById("action-confirm-icon-wrap");
  input.value = "";
  document.getElementById("action-confirm-input-wrap").classList.toggle("hidden", !_actionDanger);
  btn.disabled = _actionDanger;
  btn.classList.toggle("bg-red-600", _actionDanger);
  btn.classList.toggle("hover:bg-red-700", _actionDanger);
  btn.classList.toggle("bg-blue-600", !_actionDanger);
  btn.classList.toggle("hover:bg-blue-700", !_actionDanger);
  iconWrap.className = _actionDanger ? "bg-red-100 text-red-600 p-2.5 rounded-2xl" : "bg-blue-100 text-blue-600 p-2.5 rounded-2xl";
  document.getElementById("action-confirm-modal").classList.remove("hidden");
}
function closeActionConfirmModal() {
  document.getElementById("action-confirm-modal").classList.add("hidden");
  _actionCb = null;
}
function validateActionPhrase() {
  const v = document.getElementById("action-confirm-input").value.trim().toUpperCase();
  document.getElementById("action-confirm-btn").disabled = _actionDanger && v !== "HAPUS";
}
function executeActionConfirm() {
  const cb = _actionCb;
  closeActionConfirmModal();
  if (cb) cb();
}

/* ---------- autocomplete siswa (Poin Kehadiran) ---------- */
function handleStudentAutocomplete(prefix) {
  const input = document.getElementById(prefix + "-student-input");
  const hidden = document.getElementById(prefix + "-student-id-hidden");
  const dd = document.getElementById(prefix + "-student-dropdown");
  hidden.value = "";
  const q = input.value.trim().toLowerCase();
  if (!q) { dd.classList.add("hidden"); dd.innerHTML = ""; return; }
  const matches = students.filter((s) => String(s.nama).toLowerCase().includes(q) || String(s.id).toLowerCase().includes(q)).slice(0, 8);
  dd.innerHTML = matches.length
    ? matches.map((s) => `<button type="button" class="ac-item w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 text-xs" data-id="${escHtml(s.id)}" data-label="${escHtml(s.nama + " (" + s.id + ")")}">
        <span class="font-bold text-slate-800">${escHtml(s.nama)}</span>
        <span class="text-slate-400"> • ${escHtml(s.id)} • ${escHtml(s.kelas)} ${escHtml(getJurusanMeta(s.jurusan).code)} (${escHtml(s.subkelas || "1")})</span>
      </button>`).join("")
    : `<div class="p-2 text-xs text-slate-400">Siswa tidak ditemukan</div>`;
  dd.classList.remove("hidden");
}
document.addEventListener("click", (e) => {
  const item = e.target.closest(".ac-item");
  if (item) {
    const dd = item.parentElement;
    const prefix = dd.id.replace("-student-dropdown", "");
    document.getElementById(prefix + "-student-input").value = item.dataset.label;
    document.getElementById(prefix + "-student-id-hidden").value = item.dataset.id;
    dd.classList.add("hidden");
    return;
  }
  document.querySelectorAll('[id$="-student-dropdown"]').forEach((d) => {
    if (!d.contains(e.target)) d.classList.add("hidden");
  });
});

/* ---------- router (satu file, pindah halaman via #hash) ---------- */
const PAGE_META = {
  "dashboard": ["Dashboard", "Ringkasan data siswa SMK Maestro Islamic School"],
  "input-data": ["Input Data Siswa", "Data Siswa › Import Excel atau Tambah Manual"],
  "kenaikan-kelas": ["Kenaikan Kelas Massal", "Data Siswa › Proses kenaikan tingkat siswa"],
  "hapus-angkatan": ["Hapus Massal Angkatan", "Data Siswa › Penghapusan data siswa"],
  "hapus-siswa": ["Hapus Siswa (Personal)", "Data Siswa › Hapus satu siswa yang pindah / keluar"],
  "riwayat-aktivitas": ["Riwayat Aktivitas", "Data Siswa › Catatan log perubahan database"],
  "poin-keterlambatan": ["Poin Keterlambatan", ""],
  "poin-kehadiran": ["Poin Kehadiran", "Manajemen skor kehadiran dan rekap absensi harian"],
};
const DATA_SISWA_PAGES = ["input-data", "kenaikan-kelas", "hapus-angkatan", "hapus-siswa", "riwayat-aktivitas"];
let currentPage = "dashboard";

function navigate(page, sub) {
  const target = "#" + page + (sub ? "/" + sub : "");
  if (location.hash === target) route(); else location.hash = target;
}

// kompatibel dengan pemanggilan lama, mis. goToPage("index.html")
function goToPage(file) {
  let name = String(file || "").replace(/\.html$/, "").split("?")[0];
  if (name === "index" || name === "dashboard" || !PAGE_META[name]) name = "dashboard";
  navigate(name);
}

function _setActiveNav(page, sub) {
  document.querySelectorAll(".nav-link").forEach((a) => a.classList.toggle("active", a.dataset.nav === page));
  const inData = DATA_SISWA_PAGES.includes(page);
  const inLate = page === "poin-keterlambatan";
  if (inData) _setDropdown("dropdown-data-siswa-menu", "dropdown-chevron", true);
  if (inLate) _setDropdown("dropdown-keterlambatan-menu", "keterlambatan-chevron", true);
  document.getElementById("nav-data-siswa-trigger").classList.toggle("text-emeraldAdmin-700", inData);
  document.getElementById("nav-data-siswa-trigger").classList.toggle("bg-emeraldAdmin-100", inData);
  document.getElementById("nav-keterlambatan-trigger").classList.toggle("text-amber-800", inLate);
  document.getElementById("nav-keterlambatan-trigger").classList.toggle("bg-amber-50", inLate);
}

function route() {
  let [page, sub] = (location.hash.replace(/^#/, "") || "dashboard").split("/");
  if (!PAGE_META[page]) page = "dashboard";
  currentPage = page;

  document.querySelectorAll(".page").forEach((s) => s.classList.toggle("hidden", s.dataset.page !== page));
  document.getElementById("topbar-page-title").innerText = PAGE_META[page][0];
  document.getElementById("topbar-page-subtitle").innerText = PAGE_META[page][1];
  const btn = document.getElementById("btn-catat-pelanggaran");
  btn.classList.toggle("hidden", page !== "poin-keterlambatan");
  btn.classList.toggle("flex", page === "poin-keterlambatan");
  _setActiveNav(page, sub);
  _closeMobileSidebar();

  const P = PAGES[page] || {};
  try {
    if (!P._inited) { P._inited = true; if (P.init) P.init(); } else if (P.refresh) P.refresh();
    if (P.show) P.show(sub);
  } catch (err) { console.error("Gagal membuka halaman " + page, err); }

  updateTopbarTotal();
  lucide.createIcons();
  window.scrollTo(0, 0);
}

async function startApp() {
  try {
    await loadRemoteIntoLocalStorage();
  } catch (err) {
    console.error("Gagal memuat Google Spreadsheet:", err);
    showToast("Database belum terhubung. Periksa URL Apps Script.");
  }
  loadFromStorage();
  persistMasterJurusan();
  updateTopbarTotal();
  window.addEventListener("hashchange", route);
  window.addEventListener("storage", (e) => {
    if (!Object.values(STORAGE_KEYS).includes(e.key)) return;
    loadFromStorage();
    updateTopbarTotal();
    const P = PAGES[currentPage];
    if (P && P.refresh) P.refresh();
    if (P && P.show) P.show();
  });
  route();
}

