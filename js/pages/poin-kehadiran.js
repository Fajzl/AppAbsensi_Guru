(function(){
const __P = PAGES['poin-kehadiran'] = {};


const ATT_ICONS = { MP: 'briefcase', AKT: 'calculator', TKJ: 'network', RPL: 'code', DKV: 'palette', Farmasi: 'pill' };
let attSel = null;       // index JURUSAN_LIST yang sedang dibuka
let attKelas = 'all';    // 'all' | 'X' | 'XI' | 'XII'
let attRombel = 'all';   // 'all' | nomor rombel (subkelas)
const attInJurusan = (jurusan, j) => getJurusanMeta(jurusan).code === j.code;

__P.init = function () {
  lucide.createIcons();
  renderAttendanceTab();
};

__P.refresh = function () {
  renderAttendanceTab();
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

        // ---- kartu jurusan (tampilan awal) ----
        document.getElementById("att-grid").innerHTML = JURUSAN_LIST.map((jr, i) => {
          const list = recapList.filter((it) => attInJurusan(it.jurusan, jr));
          const boxes = ["X", "XI", "XII"].map((k) => {
            const n = list.filter((it) => it.kelas === k).length;
            return '<button onclick="event.stopPropagation();attOpen(' + i + ",'" + k + '\')" class="rounded-xl border border-slate-100 bg-slate-50 hover:bg-emeraldAdmin-50 hover:border-emeraldAdmin-300 p-2.5 text-center transition cursor-pointer">' +
              '<p class="text-[11px] font-bold text-slate-700">' + k + " " + escHtml(jr.code) + '</p><p class="text-[10px] text-slate-500">' + n + " siswa</p></button>";
          }).join("");
          return '<div onclick="attOpen(' + i + ",'all')\" title=\"Klik untuk melihat rekap kehadiran jurusan " + escHtml(jr.name) + '" class="group bg-white rounded-2xl border border-slate-200/80 hover:border-emeraldAdmin-500 p-4 space-y-3 hover:shadow-md transition cursor-pointer">' +
            '<div class="flex items-start justify-between gap-2"><div class="flex items-center gap-3 min-w-0"><div class="w-11 h-11 rounded-xl bg-emeraldAdmin-100 text-emeraldAdmin-700 group-hover:bg-emeraldAdmin-600 group-hover:text-white flex items-center justify-center shrink-0 transition"><i data-lucide="' + (ATT_ICONS[jr.code] || "book") + '" class="w-5 h-5"></i></div>' +
            '<div class="min-w-0"><p class="text-[10px] font-bold text-slate-400 uppercase">' + escHtml(jr.code) + '</p><p class="text-sm font-bold text-slate-800 leading-snug group-hover:text-emeraldAdmin-700 transition">' + escHtml(jr.name) + "</p></div></div>" +
            '<span class="text-[11px] font-semibold text-emeraldAdmin-700 bg-emeraldAdmin-50 px-2.5 py-0.5 rounded-full shrink-0">' + list.length + " Siswa</span></div>" +
            '<div class="grid grid-cols-3 gap-2">' + boxes + "</div></div>";
        }).join("");

        const gridView = document.getElementById("att-grid-view");
        const detailView = document.getElementById("att-detail-view");
        const breadcrumb = document.getElementById("att-breadcrumb");
        const mainQ = (document.getElementById("att-main-search").value || "").trim().toLowerCase();
        const BC_ROOT = '<button onclick="attClose()" class="text-emeraldAdmin-700 hover:underline font-bold cursor-pointer">Semua Jurusan</button><span>/</span>';

        if (!mainQ && (attSel === null || !JURUSAN_LIST[attSel])) {
          attSel = null;
          gridView.classList.remove("hidden");
          detailView.classList.add("hidden");
          breadcrumb.innerHTML = '<span class="text-emeraldAdmin-700 font-bold">Semua Jurusan</span>';
          lucide.createIcons();
          return;
        }
        gridView.classList.add("hidden");
        detailView.classList.remove("hidden");

        let scopeList;
        if (mainQ) {
          // ---- hasil pencarian di seluruh jurusan ----
          scopeList = recapList.filter((it) =>
            String(it.nama).toLowerCase().includes(mainQ) ||
            String(it.id).toLowerCase().includes(mainQ) ||
            String(it.jurusan).toLowerCase().includes(mainQ) ||
            getJurusanMeta(it.jurusan).code.toLowerCase().includes(mainQ));
          breadcrumb.innerHTML = BC_ROOT + '<span class="text-slate-700">Hasil Pencarian</span>';
          document.getElementById("att-detail-title").innerText = 'Hasil Pencarian "' + document.getElementById("att-main-search").value.trim() + '"';
          document.getElementById("att-detail-badge").innerText = scopeList.length + " DITEMUKAN";
          document.getElementById("att-detail-sub").innerText = "Menampilkan hasil pencarian di seluruh jurusan";
          document.getElementById("att-kelas-pills").innerHTML = "";
          document.getElementById("att-rombel-bar").classList.add("hidden");
        } else {
          // ---- detail jurusan ----
          const jr = JURUSAN_LIST[attSel];
          const jurList = recapList.filter((it) => attInJurusan(it.jurusan, jr));
          const jurIds = new Set(jurList.map((it) => String(it.id)));
          const jurLogCount = attendanceRecords.filter((r) => jurIds.has(String(r.studentId))).length;
          breadcrumb.innerHTML = BC_ROOT + '<span class="text-slate-700 font-bold">' + escHtml(jr.name) + "</span>";
          document.getElementById("att-detail-title").innerText = jr.name;
          document.getElementById("att-detail-badge").innerText = jr.code;
          document.getElementById("att-detail-sub").innerText =
            "Total " + jurList.length + " siswa • " + jurLogCount + " log kehadiran di jurusan " + jr.name;
          document.getElementById("att-kelas-pills").innerHTML = ["all", "X", "XI", "XII"].map((k) => {
            const n = k === "all" ? jurList.length : jurList.filter((it) => it.kelas === k).length;
            const on = attKelas === k;
            return '<button onclick="attSetKelas(\'' + k + '\')" class="px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ' +
              (on ? "bg-emeraldAdmin-700 text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200") + '">' +
              (k === "all" ? "Semua Kelas" : "Kelas " + k) + " (" + n + ")</button>";
          }).join("");
          const inKelas = attKelas === "all" ? jurList : jurList.filter((it) => it.kelas === attKelas);
          const rombels = [...new Set(inKelas.map((it) => String(it.subkelas || "1")))]
            .sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
          if (attRombel !== "all" && !rombels.includes(attRombel)) attRombel = "all";
          document.getElementById("att-rombel-bar").classList.remove("hidden");
          document.getElementById("att-rombel-tabs").innerHTML = rombels.length === 0
            ? '<span class="text-xs italic text-slate-400">Belum ada rombel di tingkat ini</span>'
            : ["all"].concat(rombels).map((r) => {
                const n = r === "all" ? inKelas.length : inKelas.filter((it) => String(it.subkelas || "1") === r).length;
                const on = attRombel === r;
                return '<button onclick="attSetRombel(\'' + escHtml(r) + '\')" class="px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ' +
                  (on ? "bg-emeraldAdmin-600 text-white border-emeraldAdmin-600" : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-emeraldAdmin-50") + '">' +
                  (r === "all" ? "Semua Rombel (" + n + ")" : "Rombel " + escHtml(r) + " (" + n + ")") + "</button>";
              }).join("");
          scopeList = attRombel === "all" ? inKelas : inKelas.filter((it) => String(it.subkelas || "1") === attRombel);
        }
        const scopeIds = new Set(scopeList.map((it) => String(it.id)));

        const recapSearchEl = document.getElementById("att-recap-search");
        const recapSearch = recapSearchEl
          ? recapSearchEl.value.trim().toLowerCase()
          : "";

        const filteredRecap = scopeList.filter((item) => {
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
                Belum ada data siswa di jurusan ini atau tidak cocok dengan pencarian.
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
                <td class="p-3.5 text-slate-600">${item.kelas} ${escHtml(meta.code)} (${item.subkelas})</td>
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
          if (!scopeIds.has(String(r.studentId))) return false;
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
              <td colspan="7" class="p-8 text-center text-slate-400">
                Belum ada riwayat log kehadiran yang tercatat untuk jurusan ini.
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
                <td class="p-3.5 text-slate-600 font-medium">${escHtml(r.date)}</td>
                <td class="p-3.5 font-mono text-slate-600 font-semibold">${escHtml(r.studentId)}</td>
                <td class="p-3.5 font-bold text-slate-800">${escHtml(r.studentName)}</td>
                <td class="p-3.5 text-slate-600">${escHtml(r.kelas)} ${escHtml(meta.code)} (${escHtml(r.subkelas)})</td>
                <td class="p-3.5">
                  <span class="px-2.5 py-0.5 rounded-md font-bold text-[11px] ${statusPillClass}">${escHtml(r.status)}</span>
                </td>
                <td class="p-3.5 text-center">
                  <span class="px-2 py-0.5 rounded-md font-bold ${ptsBadgeClass}">${ptsLabel}</span>
                </td>
                <td class="p-3.5 text-slate-600 max-w-xs truncate">${escHtml(r.note)}</td>
              </tr>
            `;
            })
            .join("");
        }

        lucide.createIcons();
      }

    
function attOpen(i, kelas) {
  attSel = i;
  attKelas = kelas || 'all';
  attRombel = 'all';
  const m = document.getElementById('att-main-search'); if (m) m.value = '';
  const a = document.getElementById('att-recap-search'); if (a) a.value = '';
  const b = document.getElementById('att-log-search'); if (b) b.value = '';
  renderAttendanceTab();
  window.scrollTo(0, 0);
}
function attClose() {
  attSel = null;
  attKelas = 'all';
  attRombel = 'all';
  const m = document.getElementById('att-main-search'); if (m) m.value = '';
  renderAttendanceTab();
  window.scrollTo(0, 0);
}
function attSetKelas(k) { attKelas = k; attRombel = 'all'; renderAttendanceTab(); }
function attSetRombel(r) { attRombel = r; renderAttendanceTab(); }

Object.assign(window,{renderAttendanceTab,attOpen,attClose,attSetKelas,attSetRombel});
})();