(function(){
const __P = PAGES['input-data'] = {};

let parsedExcelStudents = [];

__P.init = function () {
  lucide.createIcons();

};

__P.refresh = function () {
  
}

      function switchInputSubTab(subTab) {
        const excelTab = document.getElementById("subtab-excel");
        const manualTab = document.getElementById("subtab-manual");
        const btnExcel = document.getElementById("subtab-btn-excel");
        const btnManual = document.getElementById("subtab-btn-manual");

        if (subTab === "excel") {
          excelTab.classList.remove("hidden");
          manualTab.classList.add("hidden");
          btnExcel.className =
            "py-2.5 px-3 rounded-xl text-xs font-bold bg-emeraldAdmin-600 text-white shadow-xs flex items-center justify-center gap-2 transition cursor-pointer";
          btnManual.className =
            "py-2.5 px-3 rounded-xl text-xs font-bold text-emeraldAdmin-700 hover:bg-white/60 flex items-center justify-center gap-2 transition cursor-pointer";
        } else {
          manualTab.classList.remove("hidden");
          excelTab.classList.add("hidden");
          btnManual.className =
            "py-2.5 px-3 rounded-xl text-xs font-bold bg-emeraldAdmin-600 text-white shadow-xs flex items-center justify-center gap-2 transition cursor-pointer";
          btnExcel.className =
            "py-2.5 px-3 rounded-xl text-xs font-bold text-emeraldAdmin-700 hover:bg-white/60 flex items-center justify-center gap-2 transition cursor-pointer";
        }
      }

      function downloadTemplateExcel() {
        const templateData = [
          {
            nis: "0051234567",
            nama: "Contoh Siswa",
            jk: "L",
            angkatan: "2026",
            jurusan: "Rekayasa Perangkat Lunak",
            kelas: "X-1",
          },
        ];
        const worksheet = XLSX.utils.json_to_sheet(templateData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Data_Siswa");
        XLSX.writeFile(workbook, "Template_Input_Siswa.xlsx");
        showToast("Template Excel kosong berhasil diunduh!");
      }

      function handleExcelUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        document.getElementById("excel-filename").innerText = file.name;
        const reader = new FileReader();

        reader.onload = function (e) {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonData = XLSX.utils.sheet_to_json(firstSheet);

          parsedExcelStudents = jsonData
            .map((row) => {
              const rawJurusan = String(
                row.jurusan || row.Jurusan || row.JURUSAN || "",
              ).trim();
              const rawKelas = String(
                row.kelas || row.Kelas || row.KELAS || "",
              ).trim();
              const parsedK = parseKelasInput(rawKelas);

              return {
                id: String(
                  row.nis ||
                    row.NIS ||
                    row.Nis ||
                    row.nisn ||
                    row.NISN ||
                    row.Nisn ||
                    row.id ||
                    row.ID ||
                    row.Id ||
                    "",
                ).trim(),
                nama: String(row.nama || row.Nama || row.NAMA || "").trim(),
                jk: String(row.jk || row.JK || row.Jk || "")
                  .trim()
                  .toUpperCase(),
                angkatan: String(
                  row.angkatan || row.Angkatan || row.ANGKATAN || "",
                ).trim(),
                jurusan: normalizeJurusan(rawJurusan),
                kelas: parsedK.kelas,
                subkelas: parsedK.subkelas,
              };
            })
            .filter(
              (s) =>
                s.id && s.nama && s.jk && s.angkatan && s.jurusan && s.kelas,
            );

          const totalRows = parsedExcelStudents.length;
          const uniqueRows = [];
          const dupRows = [];
          parsedExcelStudents.forEach((st) => {
            // cek ke database + baris lain di file yang sama
            const reason =
              getDuplicateReason(st, students) ||
              (getDuplicateReason(st, uniqueRows)
                ? getDuplicateReason(st, uniqueRows) + " (ganda di dalam file)"
                : null);
            if (reason) dupRows.push({ st, reason });
            else uniqueRows.push(st);
          });
          parsedExcelStudents = uniqueRows;

          const dupBox = document.getElementById("excel-dup-info");
          const saveBtn = document.getElementById("btn-save-excel");

          if (totalRows > 0) {
            document.getElementById("excel-preview-count").innerText =
              uniqueRows.length;
            document.getElementById("excel-preview-body").innerHTML =
              uniqueRows
                .map((s) => {
                  const meta = getJurusanMeta(s.jurusan);
                  return `
              <tr>
                <td class="p-3 font-mono text-slate-600">${escHtml(s.id)}</td>
                <td class="p-3 font-semibold text-slate-800">${escHtml(s.nama)}</td>
                <td class="p-3 text-slate-600">${escHtml(s.jk)}</td>
                <td class="p-3 text-slate-600">${escHtml(s.angkatan)}</td>
                <td class="p-3 text-slate-600">${escHtml(s.jurusan)}</td>
                <td class="p-3"><span class="bg-emeraldAdmin-100 text-emeraldAdmin-700 px-2 py-0.5 rounded-md font-bold">${s.kelas} ${meta.code} (${s.subkelas})</span></td>
              </tr>
            `;
                })
                .join("");

            if (dupRows.length > 0) {
              dupBox.innerHTML = `
                <p class="font-bold text-red-700 mb-1">${dupRows.length} data duplikat dilewati (tidak akan disimpan):</p>
                <ul class="list-disc pl-5 space-y-0.5 text-red-700 max-h-32 overflow-y-auto">
                  ${dupRows.map((d) => `<li>${escHtml(d.reason)}</li>`).join("")}
                </ul>`;
              dupBox.classList.remove("hidden");
            } else {
              dupBox.classList.add("hidden");
              dupBox.innerHTML = "";
            }

            saveBtn.disabled = uniqueRows.length === 0;
            saveBtn.classList.toggle("opacity-50", uniqueRows.length === 0);
            saveBtn.classList.toggle("cursor-not-allowed", uniqueRows.length === 0);

            document
              .getElementById("excel-preview-container")
              .classList.remove("hidden");
            if (dupRows.length > 0) {
              showToast(
                `${dupRows.length} data duplikat dilewati, ${uniqueRows.length} data baru siap disimpan.`,
              );
            }
          } else {
            showToast(
              "Format kolom tidak sesuai! Wajib: nis, nama, jk, angkatan, jurusan, kelas.",
            );
          }
        };

        reader.readAsArrayBuffer(file);
      }

      function clearExcelPreview() {
        parsedExcelStudents = [];
        document.getElementById("excel-dup-info").classList.add("hidden");
        document.getElementById("excel-file-input").value = "";
        document.getElementById("excel-filename").innerText =
          "Ketuk atau seret file (.xlsx / .csv) ke sini";
        document
          .getElementById("excel-preview-container")
          .classList.add("hidden");
      }

      function saveExcelData() {
        if (parsedExcelStudents.length === 0) return;
        // cek ulang ke database saat simpan (anti duplikat)
        const toSave = [];
        let skipped = 0;
        parsedExcelStudents.forEach((st) => {
          if (
            getDuplicateReason(st, students) ||
            getDuplicateReason(st, toSave)
          ) {
            skipped++;
          } else {
            toSave.push(st);
          }
        });
        if (toSave.length === 0) {
          showToast("Semua data sudah ada di database (duplikat), tidak ada yang disimpan.");
          clearExcelPreview();
          return;
        }
        const count = toSave.length;
        students = [...toSave, ...students];
        saveToStorage();
        clearExcelPreview();
        addHistoryLog(
          "IMPORT EXCEL",
          `Mengimpor ${count} data siswa dari file Excel`,
        );
        goToPage("index.html");
        showToast(
          `${count} siswa dari Excel berhasil disimpan!` +
            (skipped ? ` (${skipped} duplikat dilewati)` : ""),
        );
      }

      function handleManualSubmit(event) {
        event.preventDefault();
        const id = document.getElementById("input-id").value.trim();
        const nama = document.getElementById("input-nama").value.trim();
        const jk = document.getElementById("input-jk").value;
        const angkatan = document.getElementById("input-angkatan").value.trim();
        const jurusan = document.getElementById("input-jurusan").value;
        const kelas = document.getElementById("input-kelas").value;
        const subkelas =
          document.getElementById("input-subkelas").value.trim() || "1";

        const newStudent = { id, nama, jk, angkatan, jurusan, kelas, subkelas };
        const dupReason = getDuplicateReason(newStudent, students);
        if (dupReason) {
          showToast("Data duplikat! " + dupReason);
          return;
        }

        students.unshift(newStudent);
        saveToStorage();
        document.getElementById("manual-form").reset();

        sessionStorage.setItem(
          "open_jurusan_window",
          JSON.stringify({ jurusan, kelas, subkelas }),
        );
        addHistoryLog(
          "TAMBAH MANUAL",
          `Menambahkan siswa baru: ${nama} (${kelas} ${getJurusanMeta(jurusan).code} - ${subkelas})`,
        );
        goToPage("index.html");
        showToast(
          `Siswa "${nama}" berhasil ditambahkan ke ${kelas} ${getJurusanMeta(jurusan).code} (${subkelas})!`,
        );
      }

    
Object.assign(window,{switchInputSubTab,downloadTemplateExcel,handleExcelUpload,clearExcelPreview,saveExcelData,handleManualSubmit});
})();