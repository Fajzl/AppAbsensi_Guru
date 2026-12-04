(function(){
const __P = PAGES['poin-kehadiran'] = {};


__P.init = function () {
  lucide.createIcons();
  document.getElementById("att-date").value = getTodayISO();
  renderAttendanceTab();
};

__P.refresh = function () {
  renderAttendanceTab();
}

      function handleAttStatusChange() {
        const select = document.getElementById("att-status");
        const selectedOption = select.options[select.selectedIndex];
        const pts = selectedOption.getAttribute("data-points");
        if (pts !== null) {
          document.getElementById("att-points").value = pts;
        }
      }

      function handleAttendanceSubmit(event) {
        event.preventDefault();
        const studentId = document.getElementById(
          "att-student-id-hidden",
        ).value;
        if (!studentId) {
          showToast("Silakan pilih siswa dari daftar hasil pencarian!");
          return;
        }

        const student = students.find(
          (s) => String(s.id) === String(studentId),
        );
        if (!student) {
          showToast("Data siswa tidak ditemukan!");
          return;
        }

        const date = document.getElementById("att-date").value || getTodayISO();
        const status = document.getElementById("att-status").value;
        const points =
          parseInt(document.getElementById("att-points").value, 10) || 0;
        const note = document.getElementById("att-note").value.trim() || "-";

        const newRecord = {
          id: Date.now(),
          studentId: student.id,
          studentName: student.nama,
          jurusan: student.jurusan,
          kelas: student.kelas,
          subkelas: student.subkelas || "1",
          date,
          status,
          points,
          note,
        };

        attendanceRecords.unshift(newRecord);
        saveAttToStorage();

        document.getElementById("att-note").value = "";
        document.getElementById("att-student-input").value = "";
        document.getElementById("att-student-id-hidden").value = "";
        renderAttendanceTab();
        const signStr = points > 0 ? "+" + points : "" + points;
        addHistoryLog(
          "POIN KEHADIRAN",
          `Mencatat kehadiran "${status}" untuk ${student.nama} (${signStr} poin)`,
        );
        showToast(
          `Catatan kehadiran "${status}" (${signStr} poin) untuk "${student.nama}" disimpan!`,
        );
      }

      function deleteAttendanceRecord(recordId) {
        const target = attendanceRecords.find((r) => r.id === recordId);
        if (!target) return;

        openActionConfirmModal(
          "Hapus Log Kehadiran",
          `Hapus catatan kehadiran "${target.status}" untuk "${target.studentName}" tanggal ${target.date}?`,
          function () {
            attendanceRecords = attendanceRecords.filter(
              (r) => r.id !== recordId,
            );
            saveAttToStorage();
            renderAttendanceTab();
            addHistoryLog(
              "HAPUS POIN KEHADIRAN",
              `Menghapus log kehadiran ${target.studentName} (${target.status} • ${target.date})`,
            );
            showToast("Log kehadiran dihapus!");
          },
          true,
        );
      }

      function openResetAttModal() {
        if (attendanceRecords.length === 0) {
          showToast("Belum ada log kehadiran untuk direset.");
          return;
        }
        openActionConfirmModal(
          "Reset Semua Log Kehadiran",
          "Seluruh catatan ketidakhadiran/reward akan dihapus dan skor siswa kembali ke 100 poin. Lanjutkan?",
          function () {
            attendanceRecords = [];
            saveAttToStorage();
            renderAttendanceTab();
            addHistoryLog(
              "RESET POIN KEHADIRAN",
              "Mengosongkan seluruh log kehadiran siswa",
            );
            showToast("Semua log kehadiran telah direset!");
          },
          true,
        );
      }

      function renderAttendanceTab() {
        const BASE_SCORE = 100;
        const studentMap = new Map();

        students.forEach((s) => {
          studentMap.set(String(s.id), {
            id: s.id,
            nama: s.nama,
            jurusan: s.jurusan,
            kelas: s.kelas,
            subkelas: s.subkelas || "1",
            sakit: 0,
            izin: 0,
            alpa: 0,
            reward: 0,
            score: BASE_SCORE,
          });
        });

        let totalAlpaBolos = 0;
        let totalSakitIzin = 0;

        attendanceRecords.forEach((r) => {
          const key = String(r.studentId);
          if (!studentMap.has(key)) {
            studentMap.set(key, {
              id: r.studentId,
              nama: r.studentName,
              jurusan: r.jurusan,
              kelas: r.kelas,
              subkelas: r.subkelas || "1",
              sakit: 0,
              izin: 0,
              alpa: 0,
              reward: 0,
              score: BASE_SCORE,
            });
          }
          const entry = studentMap.get(key);
          entry.score = Math.max(0, entry.score + (Number(r.points) || 0));

          if (r.status === "Sakit") {
            entry.sakit += 1;
            totalSakitIzin += 1;
          } else if (r.status === "Izin") {
            entry.izin += 1;
            totalSakitIzin += 1;
          } else if (r.status === "Alpa" || r.status === "Bolos") {
            entry.alpa += 1;
            totalAlpaBolos += 1;
          } else if (r.status === "Hadir Reward") {
            entry.reward += 1;
          }
        });

        const recapList = Array.from(studentMap.values()).sort(
          (a, b) => a.score - b.score || b.alpa - a.alpa,
        );

        const totalStudentsCount = recapList.length;
        const avgScore =
          totalStudentsCount > 0
            ? Math.round(
                recapList.reduce((acc, item) => acc + item.score, 0) /
                  totalStudentsCount,
              )
            : 100;
        const fullAttendanceCount = recapList.filter(
          (item) => item.score >= 100,
        ).length;

        document.getElementById("att-stat-avg").innerText = avgScore;
        document.getElementById("att-stat-full").innerText =
          fullAttendanceCount;
        document.getElementById("att-stat-alpa").innerText = totalAlpaBolos;
        document.getElementById("att-stat-sakit-izin").innerText =
          totalSakitIzin;

        const recapSearchEl = document.getElementById("att-recap-search");
        const recapSearch = recapSearchEl
          ? recapSearchEl.value.trim().toLowerCase()
          : "";

        const filteredRecap = recapList.filter((item) => {
          if (!recapSearch) return true;
          const meta = getJurusanMeta(item.jurusan);
          return (
            item.nama.toLowerCase().includes(recapSearch) ||
            String(item.id).toLowerCase().includes(recapSearch) ||
            item.jurusan.toLowerCase().includes(recapSearch) ||
            (item.kelas + " " + meta.code).toLowerCase().includes(recapSearch)
          );
        });

        const recapBody = document.getElementById("att-recap-table-body");
        if (filteredRecap.length === 0) {
          recapBody.innerHTML = `
            <tr>
              <td colspan="6" class="p-8 text-center text-slate-400">
                Belum ada data siswa atau tidak cocok dengan pencarian.
              </td>
            </tr>
          `;
        } else {
          recapBody.innerHTML = filteredRecap
            .map((item) => {
              const meta = getJurusanMeta(item.jurusan);
              let predikatBadge = `<span class="px-2.5 py-0.5 rounded-full bg-emeraldAdmin-100 text-emeraldAdmin-700 font-bold text-[10px]">Sangat Baik</span>`;
              let scoreColor = "text-emeraldAdmin-700";

              if (item.score < 70) {
                predikatBadge = `<span class="px-2.5 py-0.5 rounded-full bg-red-600 text-white font-bold text-[10px]">Perlu Pembinaan</span>`;
                scoreColor = "text-red-600";
              } else if (item.score < 85) {
                predikatBadge = `<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold text-[10px]">Cukup</span>`;
                scoreColor = "text-amber-600";
              } else if (item.score < 95) {
                predikatBadge = `<span class="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px]">Baik</span>`;
                scoreColor = "text-blue-700";
              }

              return `
              <tr class="hover:bg-slate-50/80 transition">
                <td class="p-3.5 font-mono text-slate-600 font-semibold">${item.id}</td>
                <td class="p-3.5 font-bold text-slate-800">${item.nama}</td>
                <td class="p-3.5 text-slate-600">${item.kelas} ${meta.code} (${item.subkelas})</td>
                <td class="p-3.5 text-center">
                  <span class="inline-flex items-center gap-1 text-[11px] font-semibold">
                    <span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">S:${item.sakit}</span>
                    <span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">I:${item.izin}</span>
                    <span class="px-1.5 py-0.5 rounded bg-red-50 text-red-700">A:${item.alpa}</span>
                  </span>
                </td>
                <td class="p-3.5 text-center font-extrabold ${scoreColor}">${item.score}</td>
                <td class="p-3.5 text-right">${predikatBadge}</td>
              </tr>
            `;
            })
            .join("");
        }

        const logSearchEl = document.getElementById("att-log-search");
        const logSearch = logSearchEl
          ? logSearchEl.value.trim().toLowerCase()
          : "";

        const filteredLogs = attendanceRecords.filter((r) => {
          if (!logSearch) return true;
          return (
            r.studentName.toLowerCase().includes(logSearch) ||
            String(r.studentId).toLowerCase().includes(logSearch) ||
            r.date.toLowerCase().includes(logSearch) ||
            r.status.toLowerCase().includes(logSearch) ||
            r.note.toLowerCase().includes(logSearch)
          );
        });

        const logBody = document.getElementById("att-log-table-body");
        if (filteredLogs.length === 0) {
          logBody.innerHTML = `
            <tr>
              <td colspan="8" class="p-8 text-center text-slate-400">
                Belum ada riwayat log kehadiran yang tercatat.
              </td>
            </tr>
          `;
        } else {
          logBody.innerHTML = filteredLogs
            .map((r) => {
              const meta = getJurusanMeta(r.jurusan);
              const pts = Number(r.points) || 0;
              const ptsLabel = pts > 0 ? "+" + pts : "" + pts;
              const ptsBadgeClass =
                pts > 0
                  ? "bg-emeraldAdmin-100 text-emeraldAdmin-700"
                  : "bg-red-100 text-red-700";

              let statusPillClass = "bg-slate-100 text-slate-700";
              if (r.status === "Hadir Reward")
                statusPillClass = "bg-emeraldAdmin-100 text-emeraldAdmin-700";
              else if (r.status === "Sakit")
                statusPillClass = "bg-blue-100 text-blue-700";
              else if (r.status === "Izin")
                statusPillClass = "bg-amber-100 text-amber-700";
              else if (r.status === "Alpa" || r.status === "Bolos")
                statusPillClass = "bg-red-100 text-red-700";

              return `
              <tr class="hover:bg-slate-50/80 transition">
                <td class="p-3.5 text-slate-600 font-medium">${r.date}</td>
                <td class="p-3.5 font-mono text-slate-600 font-semibold">${r.studentId}</td>
                <td class="p-3.5 font-bold text-slate-800">${r.studentName}</td>
                <td class="p-3.5 text-slate-600">${r.kelas} ${meta.code} (${r.subkelas})</td>
                <td class="p-3.5">
                  <span class="px-2.5 py-0.5 rounded-md font-bold text-[11px] ${statusPillClass}">${r.status}</span>
                </td>
                <td class="p-3.5 text-center">
                  <span class="px-2 py-0.5 rounded-md font-bold ${ptsBadgeClass}">${ptsLabel}</span>
                </td>
                <td class="p-3.5 text-slate-600 max-w-xs truncate">${r.note}</td>
                <td class="p-3.5 text-right">
                  <button onclick="deleteAttendanceRecord(${r.id})" title="Hapus Log" class="p-1.5 bg-slate-100 hover:bg-red-100 text-slate-600 hover:text-red-600 rounded-lg transition cursor-pointer">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </td>
              </tr>
            `;
            })
            .join("");
        }

        lucide.createIcons();
      }

    
Object.assign(window,{handleAttStatusChange,handleAttendanceSubmit,deleteAttendanceRecord,openResetAttModal,renderAttendanceTab});
})();