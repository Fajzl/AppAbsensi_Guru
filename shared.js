/* ===================== SHARED CONFIG & API BRIDGE ===================== */
const SPREADSHEET_ID = "1kubHG4FDHMA80ffo6qg9cOkMbRL1ifpifg6i0eMunPg";

// ISI DENGAN URL WEB APP APPS SCRIPT MASING-MASING TABEL / MENU
const API_URLS = {
  MASTER_JURUSAN: "https://script.google.com/macros/s/AKfycbyRgzi0KHRNRj-9DVqNho6xCiHPyA0IXd7G9EOelYhvRekIzY3xXmm74hmlqa3JEKrn/exec",
  RIWAYAT: "https://script.google.com/macros/s/AKfycbzpTcfPui-f8wqw8IXI3NGMpgersZ1W5LXAK7PCpzwyzEcTKW-P5Vqwdd_K0x0x-Rjv/exec",
  DATA_SISWA: "https://script.google.com/macros/s/AKfycbxKR1eEJTGRWXS3yXbhTl21pVCbCe-7-0802ia8UHpwX44PyuV0TjniuU2pYaK1Nn48/exec",
  DASHBOARD: "https://script.google.com/macros/s/AKfycbxzZ25xu382hHXL1iwZvCbXbllbtkKJFqdQGcYVEoxrAcGsy7wRyHC-gnWkM1Mv6N51/exec",
  HAPUS_MASSAL: "https://script.google.com/macros/s/AKfycbw6nUYXRgm0S05kJy2iJsXbJUmwhMTkkD5nixQjUQKo4Ido64RGXcUltP_CvMCmO1El/exec",
  HAPUS_PERSONAL: "https://script.google.com/macros/s/AKfycbysYLIWx7Na7gK6zRIdsLtUvWB6S6VCBVXbhLM1jXa3JfiXzKUUGjgmFbBFMVd55Hqe/exec",
  LOG_PELANGGARAN: "https://script.google.com/macros/s/AKfycbwSgTRlszlJqIp3Hp_kRumgO9KfoZvZ8oQwX0iXld8qfPYe8OLQ78Hw0n_NFfp_NWbC/exec",
  LOG_KEHADIRAN: "https://script.google.com/macros/s/AKfycbx8OOJQcl0g5GkXL9HvYfDUetRGoSq7dC9rtMuya2ZaDZXUsI1pIRqSZRmmAmVgbaA2fQ/exec",
  REKAP_KEHADIRAN: "https://script.google.com/macros/s/AKfycbxTEsIQ_fFeDEM4hngrmXg_6ZsH33IYgTMTj83TUqisQFTnI5I2-MREvguu9wLkBMREyw/exec",
  REKAP_PELANGGARAN: "https://script.google.com/macros/s/AKfycbwoHCeiK3iy7UxfaIjQdbWGVhmG7duwNDzkgwlMat6QX5s6HNzQytp2UIFEZKnWW0FT/exec"
};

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
let lateLogs = [];

/* ---------- API HELPER KE GOOGLE APPS SCRIPT ---------- */
async function apiGet(url, action = "read", id = "https://script.google.com/macros/s/AKfycbye9f_BHouuAAioBjGlnsXNPEusXMKpcGWiHs8IpalpcUQ_lALVJCFut8V8Ez8vuKWWEw/exec") {
  if (!url || url.includes("PASTE_URL")) return null;
  try {
    const query = id ? `?action=${action}&id=${encodeURIComponent(id)}` : `?action=${action}`;
    const res = await fetch(url + query);
    return await res.json();
  } catch (e) {
    console.warn("Gagal GET dari Spreadsheet:", e);
    return null;
  }
}

async function apiPost(url, payload) {
  if (!url || url.includes("PASTE_URL")) return null;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    return await res.json();
  } catch (e) {
    console.warn("Gagal POST ke Spreadsheet:", e);
    return null;
  }
}

/* ---------- SINKRONISASI DATA SPREADSHEET & CACHE LOKAL ---------- */
async function syncAllFromSheets() {
  // 1. Data_Siswa
  const resSiswa = await apiGet(API_URLS.DATA_SISWA, "read");
  if (resSiswa && resSiswa.success && Array.isArray(resSiswa.data)) {
    students = resSiswa.data.map(r => ({
      id: String(r.NIS || "").trim(),
      nama: String(r.NAMA || "").trim(),
      jk: String(r.JK || "").trim(),
      angkatan: String(r.ANGKATAN || "").trim(),
      jurusan: normalizeJurusan(r.JURUSAN),
      kelas: String(r.KELAS || "").trim(),
      subkelas: String(r.SUBKELAS || "1").trim()
    })).filter(s => s.id);
    localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(students));
  }

  // 2. Riwayat
  const resRiwayat = await apiGet(API_URLS.RIWAYAT, "read");
  if (resRiwayat && resRiwayat.success && Array.isArray(resRiwayat.data)) {
    historyLogs = resRiwayat.data.map(r => ({
      id: r.ID_LOG,
      time: r.WAKTU_AKTIVITAS,
      action: r.JENIS_AKSI,
      desc: r.DESKRIPSI_AKTIVITAS
    })).reverse();
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(historyLogs));
  }

  // 3. Log_Pelanggaran
  const resLate = await apiGet(API_URLS.LOG_PELANGGARAN, "read");
  if (resLate && resLate.success && Array.isArray(resLate.data)) {
    lateLogs = resLate.data.map(r => {
      const st = students.find(s => String(s.nama).toLowerCase() === String(r.NAMA_SISWA).toLowerCase());
      return {
        id: r.ID_PELANGGARAN,
        nis: st ? st.id : "-",
        nama: r.NAMA_SISWA,
        kelas: r.KELAS,
        tanggal: String(r.TANGGAL || "").slice(0, 10),
        jam: String(r.JAM || ""),
        poin: Number(r.POIN) || 0,
        keterangan: r.KETERANGAN_PELANGGARAN
      };
    });
    localStorage.setItem(STORAGE_KEYS.late, JSON.stringify(lateLogs));
  }

  // 4. Log_Kehadiran
  const resAtt = await apiGet(API_URLS.LOG_KEHADIRAN, "read");
  if (resAtt && resAtt.success && Array.isArray(resAtt.data)) {
    const ptsMap = { "Hadir Reward": 2, "Sakit": -1, "Izin": -2, "Alpa": -10, "Bolos": -15 };
    attendanceRecords = resAtt.data.map(r => {
      const st = students.find(s => String(s.id) === String(r.NIS));
      return {
        id: r.ID_KEHADIRAN,
        date: String(r.TANGGAL || "").slice(0, 10),
        studentId: String(r.NIS || ""),
        studentName: r.NAMA_SISWA,
        kelas: st ? st.kelas : parseKelasInput(r.KELAS).kelas,
        jurusan: st ? st.jurusan : "",
        subkelas: st ? st.subkelas : "1",
        status: r.STATUS_KEHADIRAN,
        points: ptsMap[r.STATUS_KEHADIRAN] !== undefined ? ptsMap[r.STATUS_KEHADIRAN] : 0,
        note: "-"
      };
    }).reverse();
    localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(attendanceRecords));
  }
}

function loadFromStorage() {
  try { students = JSON.parse(localStorage.getItem(STORAGE_KEYS.students) || "[]"); } catch (e) { students = []; }
  try { historyLogs = JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || "[]"); } catch (e) { historyLogs = []; }
  try { attendanceRecords = JSON.parse(localStorage.getItem(STORAGE_KEYS.attendance) || "[]"); } catch (e) { attendanceRecords = []; }
  try { lateLogs = JSON.parse(localStorage.getItem(STORAGE_KEYS.late) || "[]"); } catch (e) { lateLogs = []; }
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(students));
  updateTopbarTotal();
}
function saveHistoryToStorage() { localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(historyLogs)); }
function saveAttToStorage() { localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(attendanceRecords)); }
function saveLateLogs() { localStorage.setItem(STORAGE_KEYS.late, JSON.stringify(lateLogs)); }

function addHistoryLog(action, desc) {
  const timeStr = new Date().toLocaleString("id-ID");
  const idLog = "LOG-" + Date.now();
  historyLogs.unshift({ id: idLog, action, desc, time: timeStr });
  saveHistoryToStorage();
  apiPost(API_URLS.RIWAYAT, {
    action: "create",
    data: {
      ID_LOG: idLog,
      WAKTU_AKTIVITAS: timeStr,
      JENIS_AKSI: action,
      DESKRIPSI_AKTIVITAS: desc
    }
  });
}

/* ---------- HELPER UMUM ---------- */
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
  if (!t) return;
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
function updateTopbarTotal() {
  const el = document.getElementById("topbar-total-badge");
  if (el) el.innerText = students.length;
}

/* ---------- RENDER SIDEBAR & SHELL MULTIPAGE ---------- */
function renderAppShell(activeMenu, pageTitle, pageSubtitle, showCatatBtn = false) {
  const isDataSiswa = ["input-data", "kenaikan-kelas", "hapus-massal", "hapus-personal", "riwayat-aktivitas"].includes(activeMenu);
  const isKeterlambatan = ["poin-siswa", "riwayat-data-siswa"].includes(activeMenu);

  const sidebarHTML = `
  <div id="sidebar-backdrop" onclick="toggleMobileSidebar()" class="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 hidden lg:hidden transition-opacity"></div>
  <aside id="sidebar" class="fixed lg:sticky top-0 left-0 z-50 h-screen w-72 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-300 -translate-x-full lg:translate-x-0 shrink-0 shadow-lg lg:shadow-none">
    <div class="flex flex-col overflow-y-auto">
      <div class="bg-emeraldAdmin-600 text-white px-5 py-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="bg-white rounded-xl shadow-md shrink-0 w-11 h-11 flex items-center justify-center overflow-hidden border-2 border-emerald-400 p-0.5">
            <img src="https://smkmaestrobanjarmasin.sch.id/class/pluginfile.php/1/core_admin/logocompact/300x300/1780360631/logo%20smk%20maestro.png" alt="Logo SMK Maestro" class="w-full h-full object-contain" />
          </div>
          <div class="min-w-0">
            <h1 class="text-sm font-bold tracking-tight truncate">Admin Data Siswa</h1>
            <p class="text-[10px] text-emerald-100 truncate">SMK Maestro Islamic School</p>
          </div>
        </div>
        <button onclick="toggleMobileSidebar()" class="lg:hidden p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <nav class="p-4 space-y-1.5">
        <p class="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Menu Utama</p>

        <a href="dashboard.html" class="nav-link ${activeMenu === 'dashboard' ? 'active' : ''} w-full flex items-center gap-3 py-2.5 px-3.5 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold text-xs transition cursor-pointer">
          <i data-lucide="layout-dashboard" class="w-4 h-4 shrink-0"></i><span>Dashboard</span>
        </a>

        <div class="space-y-1">
          <button onclick="toggleDataSiswaDropdown()" id="nav-data-siswa-trigger" class="w-full flex items-center justify-between py-2.5 px-3.5 rounded-xl ${isDataSiswa ? 'text-emeraldAdmin-700 bg-emeraldAdmin-100' : 'text-slate-600'} hover:bg-slate-100 font-semibold text-xs transition cursor-pointer">
            <div class="flex items-center gap-3"><i data-lucide="users" class="w-4 h-4 shrink-0"></i><span>Data Siswa</span></div>
            <i data-lucide="chevron-down" id="dropdown-chevron" class="w-4 h-4 transition-transform duration-200 ${isDataSiswa ? 'rotate-180' : ''}"></i>
          </button>
          <div id="dropdown-data-siswa-menu" class="${isDataSiswa ? '' : 'hidden'} pl-4 pr-1 py-1 space-y-1 border-l-2 border-slate-100 ml-5">
            <a href="input-data.html" class="nav-link ${activeMenu === 'input-data' ? 'active' : ''} w-full text-left py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 hover:bg-emeraldAdmin-50 hover:text-emeraldAdmin-700 flex items-center gap-2.5 transition cursor-pointer">
              <i data-lucide="plus-circle" class="w-3.5 h-3.5 text-emeraldAdmin-600 shrink-0"></i><span>Input Data (Excel/Manual)</span>
            </a>
            <a href="kenaikan-kelas.html" class="nav-link ${activeMenu === 'kenaikan-kelas' ? 'active' : ''} w-full text-left py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2.5 transition cursor-pointer">
              <i data-lucide="trending-up" class="w-3.5 h-3.5 text-blue-600 shrink-0"></i><span>Kenaikan Kelas</span>
            </a>
            <a href="hapus-massal.html" class="nav-link ${activeMenu === 'hapus-massal' ? 'active' : ''} w-full text-left py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 flex items-center gap-2.5 transition cursor-pointer">
              <i data-lucide="trash-2" class="w-3.5 h-3.5 text-red-600 shrink-0"></i><span>Hapus Angkatan</span>
            </a>
            <a href="hapus-personal.html" class="nav-link ${activeMenu === 'hapus-personal' ? 'active' : ''} w-full text-left py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 flex items-center gap-2.5 transition cursor-pointer">
              <i data-lucide="user-x" class="w-3.5 h-3.5 text-red-600 shrink-0"></i><span>Hapus Siswa (Personal)</span>
            </a>
            <a href="riwayat-aktivitas.html" class="nav-link ${activeMenu === 'riwayat-aktivitas' ? 'active' : ''} w-full text-left py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 hover:bg-amber-50 hover:text-amber-700 flex items-center gap-2.5 transition cursor-pointer">
              <i data-lucide="history" class="w-3.5 h-3.5 text-amber-600 shrink-0"></i><span>Riwayat Aktivitas</span>
            </a>
          </div>
        </div>

        <div class="space-y-1">
          <button onclick="toggleKeterlambatanDropdown()" id="nav-keterlambatan-trigger" class="w-full flex items-center justify-between py-2.5 px-3.5 rounded-xl ${isKeterlambatan ? 'text-amber-800 bg-amber-50' : 'text-slate-600'} hover:bg-slate-100 font-semibold text-xs transition cursor-pointer">
            <div class="flex items-center gap-3"><i data-lucide="clock" class="w-4 h-4 shrink-0 text-amber-600"></i><span>Poin Keterlambatan</span></div>
            <i data-lucide="chevron-down" id="keterlambatan-chevron" class="w-4 h-4 transition-transform duration-200 ${isKeterlambatan ? 'rotate-180' : ''}"></i>
          </button>
          <div id="dropdown-keterlambatan-menu" class="${isKeterlambatan ? '' : 'hidden'} pl-4 pr-1 py-1 space-y-1 border-l-2 border-amber-200 ml-5">
            <a href="poin-siswa.html" class="w-full text-left py-2 px-3 rounded-xl text-xs ${activeMenu === 'poin-siswa' ? 'font-bold bg-amber-100/80 text-amber-800' : 'font-semibold text-slate-600 hover:bg-amber-50 hover:text-amber-700'} flex items-center gap-2.5 transition cursor-pointer">
              <i data-lucide="alert-circle" class="w-3.5 h-3.5 text-amber-600 shrink-0"></i><span>Point Siswa</span>
            </a>
            <a href="riwayat-data-siswa.html" class="w-full text-left py-2 px-3 rounded-xl text-xs ${activeMenu === 'riwayat-data-siswa' ? 'font-bold bg-emeraldAdmin-100 text-emeraldAdmin-800' : 'font-semibold text-slate-600 hover:bg-emeraldAdmin-50 hover:text-emeraldAdmin-700'} flex items-center gap-2.5 transition cursor-pointer">
              <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5 text-emeraldAdmin-600 shrink-0"></i><span>Riwayat Data Siswa</span>
            </a>
          </div>
        </div>

        <a href="poin-kehadiran.html" class="nav-link ${activeMenu === 'poin-kehadiran' ? 'active' : ''} w-full flex items-center gap-3 py-2.5 px-3.5 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold text-xs transition cursor-pointer">
          <i data-lucide="user-check" class="w-4 h-4 shrink-0 text-emerald-600"></i><span>Poin Kehadiran</span>
        </a>
      </nav>
    </div>
  </aside>`;

  const topbarHTML = `
  <header class="bg-white border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
    <div class="flex items-center gap-3 min-w-0">
      <button onclick="toggleMobileSidebar()" class="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-emeraldAdmin-100 text-slate-700 transition cursor-pointer">
        <i data-lucide="menu" class="w-5 h-5"></i>
      </button>
      <div class="min-w-0">
        <h2 id="topbar-page-title" class="text-sm sm:text-base font-bold text-slate-800 tracking-tight truncate">${pageTitle}</h2>
        <p id="topbar-page-subtitle" class="text-[11px] text-slate-400 hidden sm:block truncate">${pageSubtitle}</p>
      </div>
    </div>
    <div class="flex items-center gap-3 shrink-0">
      ${showCatatBtn ? `<button id="btn-catat-pelanggaran" onclick="openInputPoinModal()" class="flex px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-xs items-center gap-1.5 transition cursor-pointer">
        <i data-lucide="plus" class="w-4 h-4"></i><span>Catat Pelanggaran</span>
      </button>` : ""}
      <div class="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200/70">
        <span class="w-2 h-2 rounded-full bg-emeraldAdmin-500"></span>
        <span>Total Siswa: <strong id="topbar-total-badge" class="text-emeraldAdmin-700">0</strong></span>
      </div>
    </div>
  </header>`;

  document.getElementById("sidebar-slot").innerHTML = sidebarHTML;
  document.getElementById("topbar-slot").innerHTML = topbarHTML;
}

function toggleMobileSidebar() {
  document.getElementById("sidebar").classList.toggle("-translate-x-full");
  document.getElementById("sidebar-backdrop").classList.toggle("hidden");
}
function toggleDataSiswaDropdown() {
  document.getElementById("dropdown-data-siswa-menu").classList.toggle("hidden");
  document.getElementById("dropdown-chevron").classList.toggle("rotate-180");
}
function toggleKeterlambatanDropdown() {
  document.getElementById("dropdown-keterlambatan-menu").classList.toggle("hidden");
  document.getElementById("keterlambatan-chevron").classList.toggle("rotate-180");
}

/* ---------- MODAL KONFIRMASI TINDAKAN ---------- */
let _actionCb = null;
let _actionDanger = true;
function openActionConfirmModal(title, desc, cb, danger = true) {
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
  btn.className = _actionDanger
    ? "flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-red-300 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl transition cursor-pointer"
    : "flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition cursor-pointer";
  iconWrap.className = _actionDanger ? "bg-red-100 text-red-600 p-2.5 rounded-2xl" : "bg-blue-100 text-blue-600 p-2.5 rounded-2xl";
  document.getElementById("action-confirm-modal").classList.remove("hidden");
}
function closeActionConfirmModal() { document.getElementById("action-confirm-modal").classList.add("hidden"); _actionCb = null; }
function validateActionPhrase() {
  const v = document.getElementById("action-confirm-input").value.trim().toUpperCase();
  document.getElementById("action-confirm-btn").disabled = _actionDanger && v !== "HAPUS";
}
function executeActionConfirm() { const cb = _actionCb; closeActionConfirmModal(); if (cb) cb(); }
