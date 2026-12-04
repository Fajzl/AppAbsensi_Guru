(function(){
const __P = PAGES['kenaikan-kelas'] = {};


__P.init = function () {
  lucide.createIcons();
  updatePromoteCounter();
};

__P.refresh = function () {
  updatePromoteCounter();
}

      function getTargetPromoteStudents() {
        const fromKelas = document.getElementById("promote-from-kelas").value;
        const targetJurusan = document.getElementById("promote-jurusan").value;

        return students.filter((s) => {
          const matchKelas = s.kelas === fromKelas;
          const matchJurusan =
            targetJurusan === "Semua Jurusan" ||
            s.jurusan.toLowerCase() === targetJurusan.toLowerCase();
          return matchKelas && matchJurusan;
        });
      }

      function updatePromoteCounter() {
        renderPromoteChecklist();
      }

      function renderPromoteChecklist() {
        const matched = getTargetPromoteStudents();
        const searchQuery = document
          .getElementById("promote-search-input")
          .value.trim()
          .toLowerCase();

        const displayedStudents = matched.filter((s) => {
          return (
            s.nama.toLowerCase().includes(searchQuery) ||
            String(s.id).toLowerCase().includes(searchQuery)
          );
        });

        const checklistContainer = document.getElementById(
          "promote-students-checklist",
        );
        document.getElementById("promote-list-count").innerText =
          `${matched.length} siswa tersedia`;

        if (matched.length === 0) {
          checklistContainer.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">Tidak ada siswa pada filter kelas/jurusan ini.</p>`;
        } else if (displayedStudents.length === 0) {
          checklistContainer.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">Tidak ditemukan siswa dengan kata kunci "${searchQuery}".</p>`;
        } else {
          checklistContainer.innerHTML = displayedStudents
            .map((s) => {
              const existingCheckbox = document.getElementById(
                `chk-promote-${s.id}`,
              );
              const isChecked = existingCheckbox
                ? existingCheckbox.checked
                : false;

              return `
            <label class="flex items-center justify-between p-2 bg-white rounded-xl border border-slate-200/85 hover:bg-slate-50 transition cursor-pointer">
              <div class="flex items-center gap-2.5 min-w-0">
                <input type="checkbox" id="chk-promote-${s.id}" value="${s.id}" ${isChecked ? "checked" : ""} onchange="handlePromoteCheckChange()" class="promote-not-pass-checkbox w-4 h-4 accent-red-600 rounded cursor-pointer" />
                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-800 truncate">${s.nama} <span class="text-[10px] text-slate-400 font-normal">(NIS: ${s.id})</span></p>
                  <p class="text-[11px] text-slate-500">${s.jurusan} • Rombel ${s.subkelas || "1"}</p>
                </div>
              </div>
              <span class="text-[10px] font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-md shrink-0">Centang Jika Tidak Naik</span>
            </label>
          `;
            })
            .join("");
        }

        updatePromoteSummary(matched.length);
      }

      function handlePromoteCheckChange() {
        const matched = getTargetPromoteStudents();
        updatePromoteSummary(matched.length);
      }

      function updatePromoteSummary(totalMatched) {
        const checkedBoxes = document.querySelectorAll(
          ".promote-not-pass-checkbox:checked",
        );
        const notPassCount = checkedBoxes.length;
        const willPassCount = Math.max(0, totalMatched - notPassCount);

        const fromKelas = document.getElementById("promote-from-kelas").value;
        const targetJurusan = document.getElementById("promote-jurusan").value;
        const nextKelas = fromKelas === "X" ? "XI" : "XII";

        document.getElementById("promote-count-display").innerText =
          willPassCount;
        document.getElementById("promote-label-display").innerText =
          `Dari ${totalMatched} siswa Kelas ${fromKelas} (${targetJurusan}), ${willPassCount} siswa naik ke ${nextKelas}, ${notPassCount} siswa tidak naik kelas.`;

        const btnExecute = document.getElementById("btn-execute-promote");
        if (totalMatched > 0) {
          btnExecute.disabled = false;
          btnExecute.classList.remove(
            "disabled:bg-slate-300",
            "disabled:cursor-not-allowed",
          );
        } else {
          btnExecute.disabled = true;
          btnExecute.classList.add(
            "disabled:bg-slate-300",
            "disabled:cursor-not-allowed",
          );
        }
      }

      function executePromoteStudents() {
        const fromKelas = document.getElementById("promote-from-kelas").value;
        const targetJurusan = document.getElementById("promote-jurusan").value;
        const nextKelas = fromKelas === "X" ? "XI" : "XII";

        const matched = getTargetPromoteStudents();
        if (matched.length === 0) {
          showToast("Tidak ada siswa yang dapat diproses kenaikan kelasnya.");
          return;
        }

        const notPassIds = Array.from(
          document.querySelectorAll(".promote-not-pass-checkbox:checked"),
        ).map((cb) => cb.value);
        const willPassCount = matched.length - notPassIds.length;

        openActionConfirmModal(
          "Konfirmasi Kenaikan Kelas",
          `Yakin ingin memproses kenaikan kelas? ${willPassCount} siswa akan naik ke Kelas ${nextKelas} dan ${notPassIds.length} siswa tetap di Kelas ${fromKelas}.`,
          function () {
            students = students.map((s) => {
              const matchKelas = s.kelas === fromKelas;
              const matchJurusan =
                targetJurusan === "Semua Jurusan" ||
                s.jurusan.toLowerCase() === targetJurusan.toLowerCase();

              if (matchKelas && matchJurusan) {
                if (notPassIds.includes(String(s.id))) {
                  return s;
                }
                return {
                  ...s,
                  kelas: nextKelas,
                };
              }
              return s;
            });

            const prosesTanggal = getTodayISO();
            persistPromotion(matched.map(st => ({
              TANGGAL_PROSES:prosesTanggal,NIS:String(st.id),NAMA_SISWA:st.nama||"",
              JURUSAN:st.jurusan||"",KELAS_ASAL:fromKelas,
              KELAS_TUJUAN:notPassIds.includes(String(st.id))?fromKelas:nextKelas,
              STATUS:notPassIds.includes(String(st.id))?"TIDAK NAIK":"NAIK"
            })));
            saveToStorage();
            updateTopbarTotal();
            updatePromoteCounter();
            addHistoryLog(
              "KENAIKAN KELAS",
              `Memproses kenaikan Kelas ${fromKelas} ke ${nextKelas} (${willPassCount} siswa naik)`,
            );
            showToast(
              `Berhasil memproses kenaikan kelas (${willPassCount} siswa naik)!`,
            );
            goToPage("index.html");
          },
          false,
        );
      }

    
Object.assign(window,{getTargetPromoteStudents,updatePromoteCounter,renderPromoteChecklist,handlePromoteCheckChange,updatePromoteSummary,executePromoteStudents});
})();