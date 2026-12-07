(function(){
const __P = PAGES['poin-keterlambatan'] = {};

      const LATE_STORAGE_KEY = "smk_maestro_keterlambatan_logs";
      let lateLogs = [];
      let activeStatusFilter = "ALL";
      let selectedPointJurusan = null;
      let selectedPointKelas = "ALL";
      let currentModalStudentKey = null;

      __P.init = function () { loadLateLogs(); };
      __P.show = function (sub) { loadLateLogs(); switchKeterlambatanTab(sub || "point-siswa"); };

      function loadLateLogs() {
        try {
          const raw = localStorage.getItem(LATE_STORAGE_KEY);
          lateLogs = raw ? JSON.parse(raw) : [];
        } catch (e) {
          lateLogs = [];
        }
      }

      function saveLateLogs() {
        localStorage.setItem(LATE_STORAGE_KEY, JSON.stringify(lateLogs)); persistLateLogs(lateLogs);
      }

      function toggleKeterlambatanDropdown() {
        const menu = document.getElementById("dropdown-keterlambatan-menu");
        const chevron = document.getElementById("keterlambatan-chevron");
        menu.classList.toggle("hidden");
        chevron.classList.toggle("rotate-180");
      }

      function switchKeterlambatanTab(tabName) {
        const secPoint = document.getElementById("section-point-siswa");
        const secRiwayat = document.getElementById("section-riwayat-data");
        const btnPoint = document.getElementById("subnav-point-siswa");
        const btnRiwayat = document.getElementById("subnav-riwayat-data");
        const btnCatat = document.getElementById("btn-catat-pelanggaran");

        if (tabName === "riwayat-data") {
          secPoint.classList.add("hidden");
          secRiwayat.classList.remove("hidden");

          if (btnCatat) {
            btnCatat.classList.remove("hidden");
            btnCatat.classList.add("flex");
          }

          btnRiwayat.className = "w-full text-left py-2 px-3 rounded-xl text-xs font-bold bg-emeraldAdmin-100 text-emeraldAdmin-800 flex items-center gap-2.5 transition cursor-pointer";
          btnPoint.className = "w-full text-left py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 hover:bg-amber-50 hover:text-amber-700 flex items-center gap-2.5 transition cursor-pointer";

          document.getElementById("topbar-page-title").innerText = "Poin Keterlambatan — Riwayat Data Siswa";
          document.getElementById("topbar-page-subtitle").innerText = "Catatan lengkap seluruh kejadian pelanggaran siswa & unduh laporan Excel";
          renderRiwayatTable();
        } else {
          secRiwayat.classList.add("hidden");
          secPoint.classList.remove("hidden");

          if (btnCatat) {
            btnCatat.classList.add("hidden");
            btnCatat.classList.remove("flex");
          }

          btnPoint.className = "w-full text-left py-2 px-3 rounded-xl text-xs font-bold bg-amber-100/80 text-amber-800 flex items-center gap-2.5 transition cursor-pointer";
          btnRiwayat.className = "w-full text-left py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 hover:bg-emeraldAdmin-50 hover:text-emeraldAdmin-700 flex items-center gap-2.5 transition cursor-pointer";

          document.getElementById("topbar-page-title").innerText = "Poin Keterlambatan — Point Siswa";
          document.getElementById("topbar-page-subtitle").innerText = "Ringkasan jumlah pelanggaran & akumulasi poin tiap siswa (Mode Lihat)";
          renderPointSiswaTable();
        }
        lucide.createIcons();
      }

      function getPointStatusInfo(totalPoints) {
        if (totalPoints >= 80) {
          return {
            code: "SP3",
            label: `SP3 (${totalPoints})`,
            badgeClass: "bg-red-100 text-red-700",
          };
        }
        if (totalPoints >= 70) {
          return {
            code: "SP2",
            label: `SP2 (${totalPoints})`,
            badgeClass: "bg-rose-100 text-rose-700",
          };
        }
        if (totalPoints >= 50) {
          return {
            code: "SP1",
            label: `SP1 (${totalPoints})`,
            badgeClass: "bg-orange-100 text-orange-700",
          };
        }
        if (totalPoints >= 5) {
          return {
            code: "PEMANGGILAN",
            label: `Pemanggilan Siswa (${totalPoints})`,
            badgeClass: "bg-amber-100 text-amber-700",
          };
        }
        return {
          code: "AMAN",
          label: `Aman (${totalPoints})`,
          badgeClass: "bg-emerald-100/80 text-emerald-600",
        };
      }

      function filterByStatus(statusCode) {
        activeStatusFilter = statusCode;
        document.querySelectorAll(".status-filter-btn").forEach((btn) => {
          btn.classList.remove("ring-2", "ring-offset-1", "ring-slate-700");
        });
        const activeBtn = document.getElementById(`filter-btn-${statusCode}`);
        if (activeBtn) activeBtn.classList.add("ring-2", "ring-offset-1", "ring-slate-700");
        renderPointSiswaTable();
      }

      // Membuat kunci unik siswa (NIS + Nama dinormalisasi) agar data tidak pernah bertumpuk/ganda
      function makeStudentUniqueKey(nis, nama) {
        const cleanNis = String(nis || "").trim().toLowerCase();
        const cleanNama = String(nama || "").trim().toLowerCase().replace(/\s+/g, " ");
        return cleanNis ? `nis:${cleanNis}` : `nama:${cleanNama}`;
      }

      function getAggregatedStudentPoints() {
        const studentMap = new Map();
        const allStudents = typeof students !== "undefined" && Array.isArray(students) ? students : [];

        // 1. Daftarkan setiap siswa unik dari master data siswa terlebih dahulu
        allStudents.forEach((s) => {
          const key = makeStudentUniqueKey(s.id, s.nama);
          if (!studentMap.has(key)) {
            const code = typeof getJurusanMeta === "function" ? getJurusanMeta(s.jurusan).code : "";
            const kelasFormatted = code
              ? `${s.kelas} ${code} (${s.subkelas || "1"})`
              : `${s.kelas} (${s.subkelas || "1"})`;

            studentMap.set(key, {
              uniqueKey: key,
              nis: String(s.id || "").trim(),
              nama: String(s.nama || "").trim(),
              jurusan: normalizeJurusan(s.jurusan),
              tingkat: String(s.kelas || "").trim().toUpperCase(),
              kelas: kelasFormatted,
              violations: [],
              totalPoints: 0,
            });
          }
        });

        // 2. Gabungkan seluruh pelanggaran ke siswa yang sesuai (tidak membuat baris baru jika NIS/nama sama)
        lateLogs.forEach((log) => {
          const logNis = String(log.nis || "").trim();
          const logNama = String(log.nama || "").trim();
          let key = makeStudentUniqueKey(logNis, logNama);

          // Jika NIS kosong namun nama cocok dengan siswa di master, gabungkan ke siswa tersebut
          if (!logNis && logNama) {
            for (const [existingKey, val] of studentMap.entries()) {
              if (val.nama.toLowerCase() === logNama.toLowerCase()) {
                key = existingKey;
                break;
              }
            }
          }

          if (!studentMap.has(key)) {
            const parsedTingkat = parseKelasInput(log.kelas || "").kelas;
            studentMap.set(key, {
              uniqueKey: key,
              nis: logNis || "-",
              nama: logNama || "-",
              jurusan: normalizeJurusan(log.jurusan || ""),
              tingkat: parsedTingkat,
              kelas: log.kelas || "-",
              violations: [],
              totalPoints: 0,
            });
          }

          const record = studentMap.get(key);
          record.violations.push(log);
          record.totalPoints += Number(log.poin) || 0;
        });

        // Urutkan dari akumulasi poin tertinggi ke terendah
        return Array.from(studentMap.values()).sort((a, b) => b.totalPoints - a.totalPoints);
      }

      const POINT_JURUSAN_ICONS = {
        MP: "briefcase",
        AKT: "calculator",
        TKJ: "network",
        RPL: "code",
        DKV: "palette",
        Farmasi: "pill",
      };

      function openPointJurusanDetail(jurusanName, kelasFilter) {
        selectedPointJurusan = jurusanName;
        selectedPointKelas = kelasFilter || "ALL";
        const searchEl = document.getElementById("search-point-siswa");
        if (searchEl) searchEl.value = "";
        renderPointSiswaTable();
      }

      function closePointJurusanDetail() {
        selectedPointJurusan = null;
        selectedPointKelas = "ALL";
        const searchEl = document.getElementById("search-point-siswa");
        if (searchEl) searchEl.value = "";
        renderPointSiswaTable();
      }

      function renderPointSiswaTable() {
        const aggregated = getAggregatedStudentPoints();
        const query = (document.getElementById("search-point-siswa")?.value || "").trim().toLowerCase();

        const gridView = document.getElementById("point-jurusan-grid-view");
        const detailView = document.getElementById("point-jurusan-detail-view");
        const breadcrumb = document.getElementById("point-breadcrumb");
        const kelasPills = document.getElementById("point-kelas-pills");
        const jurusanGrid = document.getElementById("point-jurusan-grid");
        const tbody = document.getElementById("point-siswa-table-body");

        // 1. Render Jendela Kartu Per Jurusan
        if (jurusanGrid) {
          jurusanGrid.innerHTML = JURUSAN_LIST.map((j) => {
            const jurStudents = aggregated.filter(
              (item) =>
                item.jurusan.toLowerCase() === j.name.toLowerCase() ||
                item.kelas.toLowerCase().includes(" " + j.code.toLowerCase() + " ")
            );
            const totalSiswa = jurStudents.length;
            const totalKasus = jurStudents.reduce((acc, s) => acc + s.violations.length, 0);

            const kelasBoxes = ["X", "XI", "XII"]
              .map((k) => {
                const subList = jurStudents.filter((s) => s.tingkat === k);
                const subKasus = subList.reduce((acc, s) => acc + s.violations.length, 0);
                return `
                  <button
                    onclick="event.stopPropagation();openPointJurusanDetail('${escHtml(j.name)}','${k}')"
                    class="rounded-xl border border-slate-100 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 p-2.5 text-center transition cursor-pointer"
                  >
                    <p class="text-[11px] font-bold text-slate-700">${k} ${escHtml(j.code)}</p>
                    <p class="text-[10px] text-slate-500">${subList.length} siswa</p>
                    ${subKasus > 0 ? `<p class="text-[10px] text-amber-700 font-semibold">${subKasus} kasus</p>` : ""}
                  </button>`;
              })
              .join("");

            return `
              <div
                onclick="openPointJurusanDetail('${escHtml(j.name)}','ALL')"
                title="Klik untuk masuk ke halaman jurusan ${escHtml(j.name)}"
                class="group bg-white rounded-2xl border border-slate-200/80 hover:border-amber-500 p-4 shadow-2xs hover:shadow-md transition cursor-pointer space-y-3"
              >
                <div class="flex items-start justify-between gap-2.5">
                  <div class="flex items-center gap-3 min-w-0">
                    <div class="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white flex items-center justify-center shrink-0 transition">
                      <i data-lucide="${POINT_JURUSAN_ICONS[j.code] || "book"}" class="w-5 h-5"></i>
                    </div>
                    <div class="min-w-0">
                      <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">${escHtml(j.code)}</p>
                      <h4 class="text-sm font-bold text-slate-800 leading-snug group-hover:text-amber-700 transition truncate">${escHtml(j.name)}</h4>
                    </div>
                  </div>
                  <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    totalKasus > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"
                  } shrink-0">
                    ${totalSiswa} Siswa
                  </span>
                </div>

                <div class="grid grid-cols-3 gap-2">${kelasBoxes}</div>
              </div>
            `;
          }).join("");
        }

        if (!gridView || !detailView || !tbody) return;

        // Jika belum masuk jurusan dan tidak mengetik pencarian -> tampilkan Grid Jendela Jurusan
        if (!query && !selectedPointJurusan) {
          gridView.classList.remove("hidden");
          detailView.classList.add("hidden");
          if (breadcrumb) {
            breadcrumb.innerHTML = `<span class="text-amber-700 font-bold">Semua Jurusan</span>`;
          }
          lucide.createIcons();
          return;
        }

        // Masuk ke Halaman Dalam Per Jurusan (atau Hasil Pencarian)
        gridView.classList.add("hidden");
        detailView.classList.remove("hidden");
        if (kelasPills) kelasPills.innerHTML = "";

        let baseList = aggregated;
        if (query) {
          if (breadcrumb) {
            breadcrumb.innerHTML = `<button onclick="closePointJurusanDetail()" class="text-amber-700 hover:underline font-bold cursor-pointer">Semua Jurusan</button><span>/</span><span class="text-slate-700">Hasil Pencarian</span>`;
          }
          document.getElementById("point-detail-title").innerText = `Hasil Pencarian "${query}"`;
          document.getElementById("point-detail-badge").innerText = "PENCARIAN";
          document.getElementById("point-detail-sub").innerText = `Menampilkan hasil pencarian di seluruh jurusan`;
        } else if (selectedPointJurusan) {
          const meta = getJurusanMeta(selectedPointJurusan);
          const allJur = aggregated.filter(
            (item) =>
              item.jurusan.toLowerCase() === selectedPointJurusan.toLowerCase() ||
              item.kelas.toLowerCase().includes(" " + meta.code.toLowerCase() + " ")
          );

          if (breadcrumb) {
            breadcrumb.innerHTML = `<button onclick="closePointJurusanDetail()" class="text-amber-700 hover:underline font-bold cursor-pointer">Semua Jurusan</button><span>/</span><span class="text-slate-700 font-bold">${escHtml(selectedPointJurusan)}</span>`;
          }

          document.getElementById("point-detail-title").innerText = selectedPointJurusan;
          document.getElementById("point-detail-badge").innerText = meta.code;
          document.getElementById("point-detail-sub").innerText = `Total ${allJur.length} siswa terdaftar di jurusan ${selectedPointJurusan}`;

          if (kelasPills) {
            const pillItems = [
              { code: "ALL", label: `Semua (${allJur.length})` },
              { code: "X", label: `Kelas X (${allJur.filter((s) => s.tingkat === "X").length})` },
              { code: "XI", label: `Kelas XI (${allJur.filter((s) => s.tingkat === "XI").length})` },
              { code: "XII", label: `Kelas XII (${allJur.filter((s) => s.tingkat === "XII").length})` },
            ];
            kelasPills.innerHTML = pillItems
              .map((p) => {
                const isOn = selectedPointKelas === p.code;
                return `<button onclick="openPointJurusanDetail('${escHtml(selectedPointJurusan)}','${p.code}')" class="px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                  isOn ? "bg-amber-600 text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }">${p.label}</button>`;
              })
              .join("");
          }

          baseList = selectedPointKelas === "ALL" ? allJur : allJur.filter((s) => s.tingkat === selectedPointKelas);
        }

        const filtered = baseList.filter((item) => {
          const st = getPointStatusInfo(item.totalPoints).code;
          const matchStatus = activeStatusFilter === "ALL" || st === activeStatusFilter;
          const matchQuery =
            !query ||
            item.nama.toLowerCase().includes(query) ||
            String(item.nis).toLowerCase().includes(query) ||
            item.kelas.toLowerCase().includes(query) ||
            item.jurusan.toLowerCase().includes(query);
          return matchStatus && matchQuery;
        });

        if (filtered.length === 0) {
          tbody.innerHTML = `
            <tr>
              <td colspan="7" class="py-12 px-5 text-center">
                <p class="text-xs font-bold text-slate-600">Tidak ada data siswa pada tampilan ini.</p>
                <p class="text-[11px] text-slate-400 mt-1">Pilih tingkat kelas lain atau ubah filter status di atas.</p>
              </td>
            </tr>`;
          lucide.createIcons();
          return;
        }

        tbody.innerHTML = filtered
          .map((item, idx) => {
            const status = getPointStatusInfo(item.totalPoints);
            const caseCount = item.violations.length;
            const encodedKey = encodeURIComponent(item.uniqueKey);

            return `
              <tr class="hover:bg-slate-50/80 transition">
                <td class="py-3.5 px-4 font-semibold text-slate-400">${idx + 1}</td>
                <td class="py-3.5 px-4 font-mono text-xs text-slate-600">${escHtml(item.nis)}</td>
                <td class="py-3.5 px-4 font-bold text-slate-800">${escHtml(item.nama)}</td>
                <td class="py-3.5 px-4 text-slate-600">${escHtml(item.kelas)}</td>
                <td class="py-3.5 px-4 text-center">
                  <button
                    onclick="openDetailKasusModal('${encodedKey}')"
                    title="Lihat rincian pelanggaran ${escHtml(item.nama)}"
                    class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                      caseCount > 0
                        ? "bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/80"
                        : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                    } transition cursor-pointer"
                  >
                    <i data-lucide="eye" class="w-3.5 h-3.5"></i>
                    <span>${caseCount} Pelanggaran</span>
                  </button>
                </td>
                <td class="py-3.5 px-4 text-center font-extrabold text-slate-700">${item.totalPoints}</td>
                <td class="py-3.5 px-4 text-right">
                  <span class="inline-block px-3 py-1 rounded-full text-[11px] font-bold ${status.badgeClass}">
                    ${status.label}
                  </span>
                </td>
              </tr>`;
          })
          .join("");

        lucide.createIcons();
      }

      // Membuka Modal Rincian Seluruh Pelanggaran Siswa (Mode Lihat Saja / Read-Only)
      function openDetailKasusModal(encodedKey) {
        const key = decodeURIComponent(encodedKey);
        currentModalStudentKey = key;

        const aggregated = getAggregatedStudentPoints();
        const studentData = aggregated.find((item) => item.uniqueKey === key);
        if (!studentData) return;

        const status = getPointStatusInfo(studentData.totalPoints);

        document.getElementById("detail-kasus-nama").innerText = studentData.nama;
        document.getElementById("detail-kasus-sub").innerText = `NIS: ${studentData.nis} • Kelas: ${studentData.kelas}`;
        document.getElementById("detail-kasus-total-count").innerText = `${studentData.violations.length} Kasus`;
        document.getElementById("detail-kasus-total-poin").innerText = `${studentData.totalPoints} Poin`;

        const badge = document.getElementById("detail-kasus-status-badge");
        badge.className = `inline-block px-3 py-1 rounded-full text-[11px] font-bold ${status.badgeClass}`;
        badge.innerText = status.label;

        const listBody = document.getElementById("detail-kasus-list-body");
        if (studentData.violations.length === 0) {
          listBody.innerHTML = `
            <tr>
              <td colspan="4" class="py-8 px-4 text-center text-xs text-slate-400">
                Siswa ini belum memiliki catatan pelanggaran (0 kasus).
              </td>
            </tr>`;
        } else {
          const sortedViolations = [...studentData.violations].sort((a, b) =>
            `${b.tanggal} ${b.jam}`.localeCompare(`${a.tanggal} ${a.jam}`)
          );

          listBody.innerHTML = sortedViolations
            .map(
              (v, i) => `
              <tr class="hover:bg-slate-50/70">
                <td class="py-3 px-4 text-slate-400 font-medium">${i + 1}</td>
                <td class="py-3 px-4 text-slate-600">${escHtml(v.tanggal)} • <span class="font-semibold">${escHtml(v.jam)}</span></td>
                <td class="py-3 px-4 font-semibold text-slate-800 whitespace-normal">${escHtml(v.keterangan || "Pelanggaran / Keterlambatan")}</td>
                <td class="py-3 px-4 text-right">
                  <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold">+${Number(v.poin) || 0}</span>
                </td>
              </tr>`
            )
            .join("");
        }

        document.getElementById("detail-kasus-modal").classList.remove("hidden");
        lucide.createIcons();
      }

      function closeDetailKasusModal() {
        document.getElementById("detail-kasus-modal").classList.add("hidden");
        currentModalStudentKey = null;
      }

      function deleteLateLogFromModal(logId) {
        lateLogs = lateLogs.filter((l) => l.id !== logId);
        saveLateLogs();
        renderPointSiswaTable();
        renderRiwayatTable();
        if (currentModalStudentKey) {
          openDetailKasusModal(encodeURIComponent(currentModalStudentKey));
        }
        showToast("Catatan pelanggaran berhasil dihapus.");
      }

      function renderRiwayatTable() {
        const query = (document.getElementById("search-riwayat-siswa")?.value || "").trim().toLowerCase();
        const dateFilter = document.getElementById("filter-tanggal-riwayat")?.value || "";

        const sortedLogs = [...lateLogs].sort((a, b) =>
          `${b.tanggal} ${b.jam}`.localeCompare(`${a.tanggal} ${a.jam}`)
        );

        const filtered = sortedLogs.filter((log) => {
          const matchDate = !dateFilter || log.tanggal === dateFilter;
          const matchQuery =
            !query ||
            log.nama.toLowerCase().includes(query) ||
            String(log.nis).toLowerCase().includes(query) ||
            (log.keterangan || "").toLowerCase().includes(query);
          return matchDate && matchQuery;
        });

        const tbody = document.getElementById("riwayat-keterlambatan-table-body");
        if (filtered.length === 0) {
          tbody.innerHTML = `
            <tr>
              <td colspan="8" class="py-10 px-5 text-center text-xs text-slate-400">
                Belum ada riwayat pelanggaran siswa yang tercatat.
              </td>
            </tr>`;
          return;
        }

        tbody.innerHTML = filtered
          .map(
            (log, idx) => `
            <tr class="hover:bg-slate-50/70 transition">
              <td class="py-4 px-5 text-slate-400 font-medium">${idx + 1}</td>
              <td class="py-4 px-5 text-slate-600">${log.tanggal} • <span class="font-medium">${log.jam}</span></td>
              <td class="py-4 px-5 font-medium text-slate-600">${log.nis}</td>
              <td class="py-4 px-5 font-semibold text-slate-800">${log.nama}</td>
              <td class="py-4 px-5 text-slate-600">${log.kelas}</td>
              <td class="py-4 px-5 text-center">
                <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold text-xs">+${log.poin}</span>
              </td>
              <td class="py-4 px-5 text-slate-600">${log.keterangan || "-"}</td>
              <td class="py-4 px-5 text-right">
                <button onclick="deleteLateLog('${log.id}')" title="Hapus Riwayat" class="p-1.5 bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-600 rounded-lg transition cursor-pointer">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </td>
            </tr>`
          )
          .join("");
        lucide.createIcons();
      }

      function exportRiwayatToExcel() {
        if (lateLogs.length === 0) {
          showToast("Tidak ada riwayat data siswa untuk diunduh.");
          return;
        }

        const totalPerSiswa = {};
        lateLogs.forEach((l) => {
          totalPerSiswa[l.nis] = (totalPerSiswa[l.nis] || 0) + Number(l.poin || 0);
        });

        const rows = lateLogs.map((log, index) => {
          const akumulasi = totalPerSiswa[log.nis] || 0;
          const status = getPointStatusInfo(akumulasi).label;
          return {
            No: index + 1,
            Tanggal: log.tanggal,
            Jam: log.jam,
            NIS: log.nis,
            "Nama Siswa": log.nama,
            Kelas: log.kelas,
            "Poin Kejadian": Number(log.poin),
            "Total Akumulasi Poin": akumulasi,
            "Status Peringatan": status,
            "Jenis Pelanggaran / Keterangan": log.keterangan || "-",
          };
        });

        const worksheet = XLSX.utils.json_to_sheet(rows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Riwayat Pelanggaran");

        const today = new Date().toISOString().slice(0, 10);
        XLSX.writeFile(workbook, `Riwayat_Pelanggaran_Siswa_${today}.xlsx`);
        showToast("File Excel riwayat pelanggaran berhasil diunduh!");
      }

      function openInputPoinModal() {
        const select = document.getElementById("late-student-select");
        const list = typeof students !== "undefined" ? students : [];
        if (list.length === 0) {
          showToast("Data siswa masih kosong. Tambahkan siswa terlebih dahulu.");
          return;
        }

        select.innerHTML = list
          .map((s) => {
            const code = typeof getJurusanMeta === "function" ? getJurusanMeta(s.jurusan).code : s.jurusan;
            return `<option value="${s.id}">${s.nama} (${s.id}) — ${s.kelas} ${code} (${s.subkelas || "1"})</option>`;
          })
          .join("");

        const now = new Date();
        document.getElementById("late-date").value = now.toISOString().slice(0, 10);
        document.getElementById("late-time").value = now.toTimeString().slice(0, 5);
        document.getElementById("input-poin-modal").classList.remove("hidden");
      }

      function closeInputPoinModal() {
        document.getElementById("input-poin-modal").classList.add("hidden");
      }

      function handleAddLateRecord(event) {
        event.preventDefault();
        const nis = document.getElementById("late-student-select").value;
        const tanggal = document.getElementById("late-date").value;
        const jam = document.getElementById("late-time").value;
        const poin = parseInt(document.getElementById("late-points").value, 10) || 5;
        const keterangan = document.getElementById("late-note").value.trim();

        const student = (typeof students !== "undefined" ? students : []).find((s) => String(s.id) === String(nis));
        if (!student) return;

        const code = typeof getJurusanMeta === "function" ? getJurusanMeta(student.jurusan).code : student.jurusan;

        lateLogs.push({
          id: "LATE-" + Date.now(),
          nis: student.id,
          nama: student.nama,
          kelas: `${student.kelas} ${code} (${student.subkelas || "1"})`,
          tanggal,
          jam,
          poin,
          keterangan,
        });

        saveLateLogs();
        closeInputPoinModal();
        renderPointSiswaTable();
        renderRiwayatTable();
        if (typeof addHistoryLog === "function") {
          addHistoryLog("POIN", `Menambah ${poin} poin pelanggaran untuk ${student.nama}`);
        }
        showToast(`Pelanggaran "${student.nama}" berhasil dicatat!`);
      }

      function deleteLateLog(logId) {
        lateLogs = lateLogs.filter((l) => l.id !== logId);
        saveLateLogs();
        renderPointSiswaTable();
        renderRiwayatTable();
        showToast("Catatan riwayat dihapus.");
      }
    
Object.assign(window,{loadLateLogs,saveLateLogs,toggleKeterlambatanDropdown,switchKeterlambatanTab,getPointStatusInfo,filterByStatus,makeStudentUniqueKey,getAggregatedStudentPoints,openPointJurusanDetail,closePointJurusanDetail,renderPointSiswaTable,openDetailKasusModal,closeDetailKasusModal,deleteLateLogFromModal,renderRiwayatTable,exportRiwayatToExcel,openInputPoinModal,closeInputPoinModal,handleAddLateRecord,deleteLateLog});
})();