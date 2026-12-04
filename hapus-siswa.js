(function(){
const __P = PAGES['hapus-siswa'] = {};

  const LATE_STORAGE_KEY = "smk_maestro_keterlambatan_logs";
  let targetId = null;

  const list = () => (typeof students !== "undefined" && Array.isArray(students) ? students : []);
  const jur = (v) => (typeof getJurusanMeta === "function" ? getJurusanMeta(v).code : v);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function toast(msg) { showToast(msg); }

  __P.init = function () {
    
    const data = list();
    const kelas = [...new Set(data.map((s) => s.kelas))].sort();
    const jurusan = [...new Set(data.map((s) => s.jurusan))].sort();
    document.getElementById("f-kelas").innerHTML = `<option value="">Semua</option>` + kelas.map((k) => `<option>${esc(k)}</option>`).join("");
    document.getElementById("f-jurusan").innerHTML = `<option value="">Semua</option>` + jurusan.map((j) => `<option value="${esc(j)}">${esc(jur(j))}</option>`).join("");
    renderTable();
    lucide.createIcons();
  };

  function renderTable() {
    const q = document.getElementById("f-search").value.trim().toLowerCase();
    const k = document.getElementById("f-kelas").value;
    const j = document.getElementById("f-jurusan").value;
    const rows = list().filter((s) =>
      (!q || String(s.nama).toLowerCase().includes(q) || String(s.id).toLowerCase().includes(q)) &&
      (!k || s.kelas === k) && (!j || s.jurusan === j)
    );
    document.getElementById("count-info").textContent = `${rows.length} siswa ditemukan`;
    const shown = rows.slice(0, 100);
    document.getElementById("tbody").innerHTML = shown.length
      ? shown.map((s) => `
        <tr class="hover:bg-slate-50">
          <td class="py-3 px-4 font-mono text-xs">${esc(s.id)}</td>
          <td class="py-3 px-4 font-semibold">${esc(s.nama)}</td>
          <td class="py-3 px-4 text-slate-600">${esc(s.kelas)} ${esc(jur(s.jurusan))} (${esc(s.subkelas || "1")})</td>
          <td class="py-3 px-4 text-right">
            <button onclick="openModal('${esc(s.id)}')" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>Hapus
            </button>
          </td>
        </tr>`).join("") + (rows.length > 100 ? `<tr><td colspan="4" class="py-3 px-4 text-xs text-slate-400 text-center">Menampilkan 100 pertama — persempit pencarian untuk melihat lainnya.</td></tr>` : "")
      : `<tr><td colspan="4" class="py-10 text-center text-slate-400 text-sm">Tidak ada siswa yang cocok.</td></tr>`;
    lucide.createIcons();
  }

  function openModal(id) {
    const s = list().find((x) => String(x.id) === String(id));
    if (!s) return;
    targetId = s.id;
    document.getElementById("m-info").innerHTML =
      `<div class="font-bold text-slate-900">${esc(s.nama)}</div>
       <div class="text-slate-600 text-xs mt-1">NIS: ${esc(s.id)} • ${esc(s.kelas)} ${esc(jur(s.jurusan))} (${esc(s.subkelas || "1")})</div>`;
    const m = document.getElementById("modal");
    m.classList.remove("hidden"); m.classList.add("flex");
  }

  function closeModal() {
    const m = document.getElementById("modal");
    m.classList.add("hidden"); m.classList.remove("flex");
    targetId = null;
  }

  function persistStudents() { saveToStorage(); return true; }

  function confirmDelete() {
    const arr = list();
    const idx = arr.findIndex((x) => String(x.id) === String(targetId));
    if (idx === -1) return closeModal();
    const s = arr[idx];
    const alasan = document.getElementById("m-alasan").value;
    const hapusPoin = document.getElementById("m-hapus-poin").checked;

    arr.splice(idx, 1); // array `students` diubah di tempat
    persistPersonalDelete({
      ID_HAPUS:"DEL-"+Date.now(),TANGGAL_HAPUS:getTodayISO(),NIS:String(s.id),
      NAMA_SISWA:s.nama||"",KELAS_TERAKHIR:s.kelas||"",JURUSAN:s.jurusan||"",
      ALASAN_HAPUS:alasan
    });
    const saved = persistStudents();

    if (hapusPoin) {
      try {
        const logs = JSON.parse(localStorage.getItem(LATE_STORAGE_KEY) || "[]");
        localStorage.setItem(LATE_STORAGE_KEY, JSON.stringify(logs.filter((l) => String(l.nis) !== String(s.id))));
      } catch (e) {}
    }

    if (typeof addHistoryLog === "function") {
      addHistoryLog("HAPUS", `Menghapus siswa ${s.nama} (NIS ${s.id}) — ${alasan}`);
    }

    closeModal();
    renderTable();
    updateTopbarTotal();
    toast(saved === false ? `"${s.nama}" dihapus (peringatan: fungsi simpan tidak ditemukan di shared.js)` : `Data "${s.nama}" berhasil dihapus.`);
  }

  __P.refresh = __P.init;

Object.assign(window,{toast,renderTable,openModal,closeModal,persistStudents,confirmDelete});
})();