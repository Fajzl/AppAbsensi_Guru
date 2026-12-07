(function(){
const __P = PAGES['dashboard'] = {};
const ICONS = { MP: 'briefcase', AKT: 'calculator', TKJ: 'network', RPL: 'code', DKV: 'palette', Farmasi: 'pill' };
let sel = null;      // {j: index JURUSAN_LIST, kelas: 'X'|'XI'|'XII'}
let rombel = 'all';

const jurStudents = (j) => students.filter(s => String(s.jurusan).toLowerCase() === j.name.toLowerCase());
const sub = (s) => String(s.subkelas || '1');
const label = (s) => s.kelas + ' ' + getJurusanMeta(s.jurusan).code + ' ' + sub(s);

function renderStats(){
  const c = k => students.filter(s => s.kelas === k).length;
  document.getElementById('dash-total').innerText = students.length;
  document.getElementById('dash-x').innerText = c('X');
  document.getElementById('dash-xi').innerText = c('XI');
  document.getElementById('dash-xii').innerText = c('XII');
}

function renderGrid(){
  document.getElementById('dash-grid').innerHTML = JURUSAN_LIST.map((j, i) => {
    const list = jurStudents(j);
    const boxes = ['X', 'XI', 'XII'].map(k => {
      const sub_ = list.filter(s => s.kelas === k);
      const nR = new Set(sub_.map(sub)).size;
      return '<button onclick="event.stopPropagation();dashOpen('+i+',\''+k+'\')" class="rounded-xl border border-slate-100 bg-slate-50 hover:bg-emeraldAdmin-50 hover:border-emeraldAdmin-300 p-2.5 text-center transition cursor-pointer">' +
        '<p class="text-[11px] font-bold text-slate-700">'+k+' '+escHtml(j.code)+'</p><p class="text-[10px] text-slate-500">'+sub_.length+' siswa</p>' +
        (nR > 1 ? '<p class="text-[10px] text-emeraldAdmin-700 font-semibold">'+nR+' kelas</p>' : '') + '</button>';
    }).join('');
    return '<div onclick="dashOpen('+i+',\'X\')" title="Klik untuk masuk ke halaman jurusan '+escHtml(j.name)+'" class="group bg-white rounded-2xl border border-slate-200/80 hover:border-emeraldAdmin-500 p-4 space-y-3 hover:shadow-md transition cursor-pointer">' +
      '<div class="flex items-start justify-between gap-2"><div class="flex items-center gap-3 min-w-0"><div class="w-11 h-11 rounded-xl bg-emeraldAdmin-100 text-emeraldAdmin-700 group-hover:bg-emeraldAdmin-600 group-hover:text-white flex items-center justify-center shrink-0 transition"><i data-lucide="'+(ICONS[j.code]||'book')+'" class="w-5 h-5"></i></div>' +
      '<div class="min-w-0"><p class="text-[10px] font-bold text-slate-400 uppercase">'+escHtml(j.code)+'</p><p class="text-sm font-bold text-slate-800 leading-snug group-hover:text-emeraldAdmin-700 transition">'+escHtml(j.name)+'</p></div></div>' +
      '<span class="text-[11px] font-semibold text-emeraldAdmin-700 bg-emeraldAdmin-50 px-2.5 py-0.5 rounded-full shrink-0">'+list.length+' Siswa</span></div>' +
      '<div class="grid grid-cols-3 gap-2">'+boxes+'</div></div>';
  }).join('');
}

function renderDetail(){
  const gridView = document.getElementById('dash-grid-view');
  const detailView = document.getElementById('dash-detail-view');
  const breadcrumb = document.getElementById('dash-breadcrumb');
  const q = document.getElementById('dash-search').value.trim().toLowerCase();
  const kelasPills = document.getElementById('dash-kelas-pills');
  const rombelBar = document.getElementById('dash-rombel-bar');
  const tabs = document.getElementById('dash-rombel-tabs');

  if (!q && !sel) {
    gridView.classList.remove('hidden');
    detailView.classList.add('hidden');
    breadcrumb.innerHTML = '<span class="text-emeraldAdmin-700 font-bold">Semua Jurusan</span>';
    return;
  }

  gridView.classList.add('hidden');
  detailView.classList.remove('hidden');
  kelasPills.innerHTML = '';
  tabs.innerHTML = '';

  let list = [];
  let emptyMsg = 'Belum ada data siswa.';

  if (q) {
    breadcrumb.innerHTML = '<button onclick="dashClose()" class="text-emeraldAdmin-700 hover:underline font-bold cursor-pointer">Semua Jurusan</button><span>/</span><span class="text-slate-700">Hasil Pencarian</span>';
    list = students.filter(s => String(s.nama).toLowerCase().includes(q) || String(s.id).toLowerCase().includes(q) ||
      String(s.jurusan).toLowerCase().includes(q) || getJurusanMeta(s.jurusan).code.toLowerCase().includes(q));
    document.getElementById('dash-detail-title').innerText = 'Hasil Pencarian "' + q + '"';
    document.getElementById('dash-detail-badge').innerText = list.length + ' DITEMUKAN';
    document.getElementById('dash-detail-sub').innerText = 'Menampilkan hasil pencarian di seluruh jurusan';
    rombelBar.classList.add('hidden');
    emptyMsg = 'Tidak ada data siswa yang cocok dengan kata kunci "' + escHtml(q) + '".';
  } else if (sel) {
    const j = JURUSAN_LIST[sel.j];
    const allJur = jurStudents(j);
    const activeKelas = sel.kelas || 'X';

    breadcrumb.innerHTML = '<button onclick="dashClose()" class="text-emeraldAdmin-700 hover:underline font-bold cursor-pointer">Semua Jurusan</button><span>/</span><span class="text-slate-700 font-bold">' + escHtml(j.name) + '</span>';

    document.getElementById('dash-detail-title').innerText = j.name;
    document.getElementById('dash-detail-badge').innerText = j.code;
    document.getElementById('dash-detail-sub').innerText = 'Total ' + allJur.length + ' siswa terdaftar di jurusan ' + j.name;

    // Pill Kelas X (0), Kelas XI (0), Kelas XII (0)
    kelasPills.innerHTML = ['X', 'XI', 'XII'].map(k => {
      const cnt = allJur.filter(s => s.kelas === k).length;
      const isOn = activeKelas === k;
      return '<button onclick="dashOpen('+sel.j+',\''+k+'\')" class="px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ' +
        (isOn ? 'bg-emeraldAdmin-700 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200') + '">' +
        'Kelas ' + k + ' (' + cnt + ')</button>';
    }).join('');

    // Filter kelas aktif & rombel
    const allInKelas = allJur.filter(s => s.kelas === activeKelas);
    const rombels = [...new Set(allInKelas.map(sub))].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
    if (rombel !== 'all' && !rombels.includes(rombel)) rombel = 'all';

    rombelBar.classList.remove('hidden');
    if (rombels.length === 0) {
      tabs.innerHTML = '<span class="text-xs italic text-slate-400">Belum ada rombel di tingkat ini</span>';
      list = [];
      emptyMsg = 'Belum ada data siswa di Rombel 1 (' + activeKelas + ' ' + j.code + ')';
    } else {
      tabs.innerHTML = ['all'].concat(rombels).map(r => {
        const n = r === 'all' ? allInKelas.length : allInKelas.filter(s => sub(s) === r).length;
        const on = rombel === r;
        return '<button onclick="dashRombel(\''+escHtml(r)+'\')" class="px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ' +
          (on ? 'bg-emeraldAdmin-600 text-white border-emeraldAdmin-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-emeraldAdmin-50') + '">' +
          (r === 'all' ? 'Semua Rombel (' + n + ')' : 'Rombel ' + escHtml(r) + ' (' + n + ')') + '</button>';
      }).join('');
      list = rombel === 'all' ? allInKelas : allInKelas.filter(s => sub(s) === rombel);
      emptyMsg = 'Belum ada data siswa di Rombel ' + (rombel === 'all' ? '1' : rombel) + ' (' + activeKelas + ' ' + j.code + ')';
    }
  }

  document.getElementById('dash-list-body').innerHTML = list.length ? list.slice(0, 300).map((s, idx) => {
    const cur = sub(s);
    const max = Math.max(6, Number(cur) + 1 || 6);
    let opts = '';
    for (let n = 1; n <= max; n++) opts += '<option value="'+n+'"'+(String(n) === cur ? ' selected' : '')+'>Rombel '+n+'</option>';
    if (!/^\d+$/.test(cur)) opts += '<option value="'+escHtml(cur)+'" selected>Rombel '+escHtml(cur)+'</option>';
    return '<tr class="hover:bg-slate-50/80 transition">' +
      '<td class="py-3.5 px-4 font-semibold text-slate-400">'+(idx + 1)+'</td>' +
      '<td class="py-3.5 px-4 font-mono text-slate-600">'+escHtml(s.id)+'</td>' +
      '<td class="py-3.5 px-4 font-bold text-slate-800">'+escHtml(s.nama)+'</td>' +
      '<td class="py-3.5 px-4 text-center font-semibold text-slate-600">'+escHtml(s.jk)+'</td>' +
      '<td class="py-3.5 px-4"><span class="bg-emeraldAdmin-100 text-emeraldAdmin-700 px-2.5 py-0.5 rounded-md font-bold">'+escHtml(label(s))+'</span></td>' +
      '<td class="py-3.5 px-4 text-slate-600">'+escHtml(s.angkatan)+'</td>' +
      '<td class="py-3.5 px-4 text-right"><div class="inline-flex items-center gap-2"><button type="button" data-id="'+escHtml(s.id)+'" onclick="dashShowQR(this.dataset.id)" class="px-3 py-1.5 rounded-lg bg-emeraldAdmin-700 hover:bg-emeraldAdmin-800 text-white text-xs font-bold cursor-pointer">QR</button><select data-id="'+escHtml(s.id)+'" onchange="dashSetRombel(this.dataset.id,this.value)" class="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer">'+opts+'</select></div></td></tr>';
  }).join('') : '<tr><td colspan="7" class="py-12 px-4 text-center"><p class="text-xs font-bold text-slate-600">' + emptyMsg + '</p><p class="text-[11px] text-slate-400 mt-1">Tambahkan siswa melalui menu Data Siswa › Input Data.</p></td></tr>';
}


function ensureQRModal(){
  if(document.getElementById('student-qr-modal')) return;
  const modal=document.createElement('div');
  modal.id='student-qr-modal';
  modal.className='hidden fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4';
  modal.innerHTML=`<div class="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center relative">
    <h3 class="font-extrabold text-slate-800 text-lg mb-4">QR Code Siswa</h3>
    <div class="bg-white border border-slate-200 rounded-2xl p-3 inline-flex items-center justify-center min-w-[224px] min-h-[224px]">
      <div id="student-qr-canvas"></div>
    </div>
    <p id="student-qr-name" class="font-extrabold text-slate-800 mt-4"></p>
    <p id="student-qr-meta" class="text-sm text-slate-500 mt-1"></p>
    <div class="grid grid-cols-2 gap-2 mt-5">
      <button type="button" onclick="dashDownloadQR()" class="rounded-xl bg-emeraldAdmin-700 hover:bg-emeraldAdmin-800 text-white text-sm font-bold py-2.5">Unduh PNG</button>
      <button type="button" onclick="dashCloseQR()" class="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold py-2.5">Tutup</button>
    </div>
  </div>`;
  modal.addEventListener('click',e=>{if(e.target===modal)dashCloseQR();});
  document.body.appendChild(modal);
}
let activeQRStudent=null;
function dashShowQR(encodedId){
  const id=String(encodedId);
  const student=students.find(x=>String(x.id)===id);
  if(!student){showToast('Data siswa tidak ditemukan.');return;}
  if(typeof QRCode==='undefined'){showToast('Library QR belum termuat. Muat ulang halaman.');return;}
  activeQRStudent=student;
  ensureQRModal();
  const modal=document.getElementById('student-qr-modal');
  const target=document.getElementById('student-qr-canvas');
  target.innerHTML='';
  const meta=label(student);
  const payload=['DATA SISWA SMK MAESTRO ISLAMIC SCHOOL','NIS: '+student.id,'Nama: '+student.nama,'Kelas: '+meta,'Angkatan: '+(student.angkatan||'-'),'Jenis Kelamin: '+(student.jk||'-')].join('\n');
  new QRCode(target,{text:payload,width:200,height:200,colorDark:'#000000',colorLight:'#ffffff',correctLevel:QRCode.CorrectLevel.M});
  document.getElementById('student-qr-name').textContent=student.nama;
  document.getElementById('student-qr-meta').textContent='NIS: '+student.id+' • '+meta;
  modal.classList.remove('hidden');
}
function dashCloseQR(){
  const modal=document.getElementById('student-qr-modal');
  if(modal)modal.classList.add('hidden');
}
function dashDownloadQR(){
  const canvas=document.querySelector('#student-qr-canvas canvas');
  const img=document.querySelector('#student-qr-canvas img');
  const source=canvas||img;
  if(!source){showToast('QR belum siap diunduh.');return;}
  const a=document.createElement('a');
  a.href=canvas?canvas.toDataURL('image/png'):img.src;
  a.download='QR-'+String(activeQRStudent?.id||'siswa')+'.png';
  a.click();
}

function dashRender(){ renderStats(); renderGrid(); renderDetail(); lucide.createIcons(); }
function dashOpen(i, kelas){ sel = { j: i, kelas: kelas || 'X' }; rombel = 'all'; document.getElementById('dash-search').value = ''; dashRender(); }
function dashClose(){ sel = null; rombel = 'all'; document.getElementById('dash-search').value = ''; dashRender(); }
function dashRombel(r){ rombel = r; dashRender(); }
function dashSetRombel(id, val){
  const s = students.find(x => String(x.id) === String(id));
  if (!s || sub(s) === String(val)) return;
  const old = sub(s);
  s.subkelas = String(val);
  saveToStorage();
  addHistoryLog('PINDAH ROMBEL', 'Memindahkan ' + s.nama + ' dari ' + s.kelas + ' ' + getJurusanMeta(s.jurusan).code + ' ' + old + ' ke rombel ' + val);
  if (sel && rombel !== 'all') rombel = String(val);
  dashRender();
  showToast(s.nama + ' dipindah ke ' + label(s));
}

__P.init = dashRender;
__P.refresh = dashRender;
__P.show = function(){
  try {
    const raw = sessionStorage.getItem('open_jurusan_window');
    if (raw) {
      const w = JSON.parse(raw);
      sessionStorage.removeItem('open_jurusan_window');
      const i = JURUSAN_LIST.findIndex(j => j.name.toLowerCase() === String(w.jurusan).toLowerCase());
      if (i >= 0) { sel = { j: i, kelas: w.kelas || 'X' }; rombel = String(w.subkelas || 'all'); document.getElementById('dash-search').value = ''; dashRender(); }
    }
  } catch (e) {}
};
Object.assign(window,{dashRender,dashOpen,dashClose,dashRombel,dashSetRombel,dashShowQR,dashCloseQR,dashDownloadQR});
})();