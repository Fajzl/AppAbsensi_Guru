/* Google Spreadsheet API client. Ganti URL deployment Web App di bawah. */
const API_BASE_URL = "https://script.google.com/macros/s/AKfycbwdRJdS22RuKshgDDDt5Ljtgopl5BdvuDpjJ9IZdKaLjcYNm0upXwDJm61i_4BppVy7/exec"; // contoh: https://script.google.com/macros/s/DEPLOYMENT_ID/exec

async function apiGet(table) {
  if (!API_BASE_URL) throw new Error("API_BASE_URL belum diisi.");
  const url = API_BASE_URL + "?action=read&table=" + encodeURIComponent(table);
  const res = await fetch(url, {method:"GET", redirect:"follow"});
  const json = await res.json();
  if (!json.success) throw new Error(json.message || "Gagal membaca " + table);
  return json.data || [];
}
async function apiPost(payload) {
  if (!API_BASE_URL) return;
  const res = await fetch(API_BASE_URL, {
    method:"POST",
    headers:{"Content-Type":"text/plain;charset=utf-8"},
    body:JSON.stringify(payload),
    redirect:"follow"
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.message || "Permintaan database gagal");
  return json;
}
function quietPersist(payload) {
  if (!API_BASE_URL) return;
  apiPost(payload).catch(err => {
    console.error("Sinkronisasi spreadsheet gagal:", err);
    if (typeof showToast === "function") showToast("Gagal menyimpan ke Google Spreadsheet.");
  });
}
function persistStudents(list) {
  quietPersist({action:"replace",table:"Data_Siswa",data:list.map(s=>({
    NIS:String(s.id||""),NAMA:s.nama||"",JK:s.jk||"",ANGKATAN:s.angkatan||"",
    JURUSAN:s.jurusan||"",KELAS:s.kelas||"",SUBKELAS:s.subkelas||"1"
  }))});
  const rows = (typeof JURUSAN_LIST !== "undefined" ? JURUSAN_LIST : []).map(j => {
    const own = list.filter(s => String(s.jurusan).toLowerCase() === j.name.toLowerCase());
    return {KODE_JURUSAN:j.code,NAMA_JURUSAN:j.name,
      KELAS_X:own.filter(s=>s.kelas==="X").length,
      KELAS_XI:own.filter(s=>s.kelas==="XI").length,
      KELAS_XII:own.filter(s=>s.kelas==="XII").length,TOTAL_PERJURUSAN:own.length};
  });
  quietPersist({action:"replace",table:"Dashboard",data:rows});
}
function persistHistory(list) {
  quietPersist({action:"replace",table:"Riwayat",data:list.map(x=>({
    ID_LOG:String(x.id),WAKTU_AKTIVITAS:x.time||"",JENIS_AKSI:x.action||"",DESKRIPSI_AKTIVITAS:x.desc||""
  }))});
}
function persistAttendance(list) {
  quietPersist({action:"replace",table:"Log_Kehadiran",data:list.map(x=>({
    ID_KEHADIRAN:String(x.id),TANGGAL:x.date||"",NIS:String(x.studentId||""),
    NAMA_SISWA:x.studentName||"",KELAS:(x.kelas||"")+(x.subkelas ? " "+x.subkelas : ""),
    STATUS_KEHADIRAN:x.status||""
  }))});
}
function persistLateLogs(list) {
  quietPersist({action:"replace",table:"Log_Pelanggaran",data:list.map(x=>({
    ID_PELANGGARAN:String(x.id),TANGGAL:x.tanggal||"",JAM:x.jam||"",
    NIS:String(x.nis||""),NAMA_SISWA:x.nama||"",KELAS:x.kelas||"",
    POIN:Number(x.poin||0),KETERANGAN_PELANGGARAN:x.keterangan||""
  }))});
}
function persistPromotion(records) {
  (records || []).forEach(r => quietPersist({action:"create",table:"Kenaikan_Kelas",data:r}));
}
function persistBulkDelete(record) {
  quietPersist({action:"create",table:"Hapus_Massal",data:record});
}
function persistPersonalDelete(record) {
  quietPersist({action:"create",table:"Hapus_Personal",data:record});
}
function persistMasterJurusan() {
  const rows = (typeof JURUSAN_LIST !== "undefined" ? JURUSAN_LIST : []).map(j=>({KODE_JURUSAN:j.code,NAMA_JURUSAN:j.name}));
  quietPersist({action:"replace",table:"Master Jurusan",data:rows});
}

async function loadRemoteIntoLocalStorage() {
  if (!API_BASE_URL) return;
  const [s,h,a,l] = await Promise.all([
    apiGet("Data_Siswa"), apiGet("Riwayat"), apiGet("Log_Kehadiran"), apiGet("Log_Pelanggaran")
  ]);
  localStorage.setItem("smk_maestro_students", JSON.stringify(s.map(x=>({
    id:String(x.NIS||""),nama:x.NAMA||"",jk:x.JK||"",angkatan:String(x.ANGKATAN||""),
    jurusan:x.JURUSAN||"",kelas:x.KELAS||"",subkelas:String(x.SUBKELAS||"1")
  }))));
  localStorage.setItem("smk_maestro_history", JSON.stringify(h.map(x=>({
    id:x.ID_LOG, time:x.WAKTU_AKTIVITAS||"", action:x.JENIS_AKSI||"", desc:x.DESKRIPSI_AKTIVITAS||""
  }))));
  localStorage.setItem("smk_maestro_kehadiran", JSON.stringify(a.map(x=>({
    id:x.ID_KEHADIRAN,studentId:String(x.NIS||""),studentName:x.NAMA_SISWA||"",
    jurusan:"",kelas:String(x.KELAS||"").split(" ")[0]||"",subkelas:"",
    date:x.TANGGAL||"",status:x.STATUS_KEHADIRAN||"",
    points:({"Hadir Reward":2,"Sakit":-1,"Izin":-2,"Alpa":-10,"Bolos":-15})[x.STATUS_KEHADIRAN]||0,note:""
  }))));
  localStorage.setItem("smk_maestro_keterlambatan_logs", JSON.stringify(l.map(x=>({
    id:x.ID_PELANGGARAN,nis:String(x.NIS||""),nama:x.NAMA_SISWA||"",kelas:x.KELAS||"",
    tanggal:x.TANGGAL||"",jam:x.JAM||"",poin:Number(x.POIN||0),keterangan:x.KETERANGAN_PELANGGARAN||""
  }))));
}
