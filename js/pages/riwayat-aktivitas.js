(function(){
const __P = PAGES['riwayat-aktivitas'] = {};


__P.init = function () {
  lucide.createIcons();
  renderHistoryList();
};

__P.refresh = function () {
  renderHistoryList();
}

      function renderHistoryList() {
        const container = document.getElementById("history-list-container");
        if (!container) return;

        if (historyLogs.length === 0) {
          container.innerHTML = `
          <div class="text-center py-10 text-slate-400 text-xs">
            <i data-lucide="info" class="w-8 h-8 mx-auto mb-2 opacity-40"></i>
            Belum ada riwayat aktivitas yang tercatat.
          </div>
        `;
          lucide.createIcons();
          return;
        }

        container.innerHTML = historyLogs
          .map(
            (log) => `
        <div class="p-3.5 bg-slate-50 border border-slate-200/70 rounded-xl flex items-start justify-between gap-3">
          <div class="space-y-0.5">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 bg-emeraldAdmin-100 text-emeraldAdmin-700 font-bold text-[10px] rounded-md">${escHtml(log.action)}</span>
              <span class="text-xs font-bold text-slate-800">${escHtml(log.desc)}</span>
            </div>
            <p class="text-[11px] text-slate-400">${escHtml(log.time)}</p>
          </div>
        </div>
      `,
          )
          .join("");

        lucide.createIcons();
      }

      function clearHistory() {
        openActionConfirmModal(
          "Bersihkan Riwayat",
          "Apakah Anda yakin ingin menghapus seluruh riwayat aktivitas?",
          function () {
            historyLogs = [];
            saveHistoryToStorage();
            renderHistoryList();
            showToast("Riwayat aktivitas dibersihkan!");
          },
          true,
        );
      }

    
Object.assign(window,{renderHistoryList,clearHistory});
})();