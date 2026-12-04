const PAGE_FILES = ["dashboard","input-data","kenaikan-kelas","hapus-angkatan","hapus-siswa","riwayat-aktivitas","poin-keterlambatan","poin-kehadiran"];
async function loadPageFragments() {
  const host = document.getElementById("page-container");
  const results = await Promise.all(PAGE_FILES.map(async name => {
    const response = await fetch("pages/" + name + ".html");
    if (!response.ok) throw new Error("Tidak dapat memuat halaman " + name);
    return response.text();
  }));
  host.innerHTML = results.join("\n");
  if (window.lucide) lucide.createIcons();
  await startApp();
}
window.addEventListener("DOMContentLoaded", () => {
  loadPageFragments().catch(err => {
    console.error(err);
    const host = document.getElementById("page-container");
    host.innerHTML = '<div class="p-6 text-sm text-red-600 bg-white rounded-xl">Gagal memuat menu aplikasi. Jalankan melalui web server (bukan file://) dan pastikan folder pages tersedia.</div>';
  });
});
