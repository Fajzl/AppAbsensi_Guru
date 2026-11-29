(() => {
  const cfg = window.APP_CONFIG || {};
  const page = (location.pathname.split("/").pop() || "dashboard.html").replace(".html","");
  const endpoint = (cfg.PAGE_ENDPOINTS || {})[page] || "";
  const configured = /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(endpoint);
  let queue = Promise.resolve();

  async function request(payload) {
    if (!configured) return { skipped: true };
    // Urutkan request dari halaman yang sama.
    queue = queue.then(async () => {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        redirect: "follow"
      });
      if (!response.ok) throw new Error(`Google Sheets API: HTTP ${response.status}`);
      const result = await response.json();
      if (!result.ok) throw new Error(result.message || "Sinkronisasi gagal");
      return result;
    });
    return queue;
  }

  function studentsFromApp() {
    return (window.students || []).map(s => ({
      NIS:String(s.id ?? s.NIS ?? ""), NAMA:String(s.nama ?? s.NAMA ?? ""),
      JK:String(s.jk ?? s.JK ?? ""), ANGKATAN:String(s.angkatan ?? s.ANGKATAN ?? ""),
      JURUSAN:String(s.jurusan ?? s.JURUSAN ?? ""), KELAS:String(s.kelas ?? s.KELAS ?? ""),
      SUBKELAS:String(s.subkelas ?? s.SUBKELAS ?? "")
    }));
  }
  function historyFromApp() {
    return (window.historyLogs || []).map((h,i) => ({
      ID_LOG:String(h.id ?? Date.now()+i), WAKTU_AKTIVITAS:String(h.time ?? ""),
      JENIS_AKSI:String(h.action ?? ""), DESKRIPSI_AKTIVIAS:String(h.desc ?? "")
    }));
  }

  window.SheetsSync = {
    enabled: () => configured,
    async load() {
      if (!configured) return null;
      const response = await fetch(`${endpoint}?action=load`, {redirect:"follow"});
      if (!response.ok) throw new Error("Tidak dapat membaca Google Sheets");
      const result = await response.json();
      if (!result.ok) throw new Error(result.message || "Gagal memuat data");
      return result;
    },
    saveStudents() { return request({action:"saveStudents", rows:studentsFromApp()}); },
    saveHistory() { return request({action:"saveHistory", rows:historyFromApp()}); },
    recordPromotion(rows) { return request({action:"appendPromotion", rows:rows || []}); },
    recordBulkDelete(row) { return request({action:"appendBulkDelete", row:row || null}); }
  };
})();