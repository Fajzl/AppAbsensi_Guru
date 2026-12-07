(function(){
const __P = PAGES['hapus-angkatan'] = {};


__P.init = function () {
  lucide.createIcons();
  updateDeleteCounter();
};

__P.refresh = function () {
  updateDeleteCounter();
}

      function getTargetDeleteStudents() {
        const targetKelas = document.getElementById("delete-kelas").value;
        const targetJurusan = document.getElementById("delete-jurusan").value;

        return students.filter((s) => {
          const matchKelas = s.kelas === targetKelas;
          const matchJurusan =
            targetJurusan === "Semua Jurusan" ||
            s.jurusan.toLowerCase() === targetJurusan.toLowerCase();
          return matchKelas && matchJurusan;
        });
      }

      function updateDeleteCounter() {
        const targetKelas = document.getElementById("delete-kelas").value;
        const targetJurusan = document.getElementById("delete-jurusan").value;
        const matched = getTargetDeleteStudents();

        document.getElementById("delete-count-display").innerText =
          matched.length;
        document.getElementById("delete-label-display").innerText =
          `Kelas ${targetKelas} • ${targetJurusan}`;
        document.getElementById("btn-open-delete-modal").disabled =
          matched.length === 0;
      }

      function openDeleteModal() {
        const matched = getTargetDeleteStudents();
        if (matched.length === 0) return;

        const targetKelas = document.getElementById("delete-kelas").value;
        const targetJurusan = document.getElementById("delete-jurusan").value;

        document.getElementById("modal-target-count").innerText =
          `${matched.length} siswa`;
        document.getElementById("modal-target-desc").innerText =
          `Kelas ${targetKelas} - ${targetJurusan}`;
        document.getElementById("confirm-delete-input").value = "";
        document.getElementById("btn-confirm-delete-exec").disabled = true;
        document.getElementById("delete-modal").classList.remove("hidden");
      }

      function closeDeleteModal() {
        document.getElementById("delete-modal").classList.add("hidden");
      }

      function validateDeletePhrase() {
        const val = document
          .getElementById("confirm-delete-input")
          .value.trim()
          .toUpperCase();
        document.getElementById("btn-confirm-delete-exec").disabled =
          val !== "HAPUS";
      }

      function executeBulkDelete() {
        const targetKelas = document.getElementById("delete-kelas").value;
        const targetJurusan = document.getElementById("delete-jurusan").value;
        const beforeCount = students.length;

        students = students.filter((s) => {
          const matchKelas = s.kelas === targetKelas;
          const matchJurusan =
            targetJurusan === "Semua Jurusan" ||
            s.jurusan.toLowerCase() === targetJurusan.toLowerCase();
          return !(matchKelas && matchJurusan);
        });

        const deletedCount = beforeCount - students.length;
        persistBulkDelete({
          TANGGAL_HAPUS:getTodayISO(),TINGKAT_KELAS_TARGET:targetKelas,
          KELAS_JURUSAN_TARGET:targetJurusan,
          NAMA_JURUSAN_TARGET:targetJurusan,
          JUMLAH_SISWA_DIHAPUS:deletedCount
        });
        saveToStorage();
        closeDeleteModal();
        updateDeleteCounter();
        updateTopbarTotal();
        addHistoryLog(
          "HAPUS MASSAL",
          `Menghapus ${deletedCount} siswa Kelas ${targetKelas} (${targetJurusan})`,
        );
        showToast(`${deletedCount} data siswa berhasil dihapus permanen!`);
      }

    
Object.assign(window,{getTargetDeleteStudents,updateDeleteCounter,openDeleteModal,closeDeleteModal,validateDeletePhrase,executeBulkDelete});
})();