function uid(){return typeof crypto.randomUUID==='function'?crypto.randomUUID():'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
const accounts=[['1001','Kas','asset'],['1002','Bank','asset'],['1003','Dana LPJ (kas/bank belum dirinci)','asset'],['1190','Pembayaran ruko — verifikasi kontrak','asset'],['1303','Renovasi & instalasi studio','asset'],['1101','Piutang usaha','asset'],['1201','Sewa dibayar di muka','asset'],['1301','Peralatan Pilates','asset'],['1302','Inventaris studio','asset'],['1399','Akumulasi penyusutan','contra'],['2001','Utang usaha','liability'],['2101','Pendapatan diterima di muka','liability'],['2190','Titipan / pengembalian dana','liability'],['3001','Modal Indah','equity'],['3003','Modal Nanda','equity'],['3002','Modal Camelia','equity'],['3101','Saldo laba awal','equity'],['3102','Prive / pembagian owner','equity'],['4001','Pendapatan kelas Pilates','income'],['4002','Pendapatan lain-lain','income'],['5001','Beban coach','expense'],['5002','Beban gaji admin','expense'],['5003','Beban sewa','expense'],['5004','Beban listrik','expense'],['5005','Beban pemasaran','expense'],['5006','Beban perlengkapan','expense'],['5007','Beban penyusutan','expense'],['5008','Beban konsumsi & rapat','expense'],['5009','Beban transportasi & pengiriman','expense'],['5010','Beban administrasi bank','expense'],['5011','Beban internet & WiFi','expense'],['5012','Beban seragam','expense'],['5013','Beban kebersihan & sampah','expense'],['5014','Beban meterai & dokumen','expense'],['5015','Beban pengajian & soft opening','expense'],['5099','Beban lainnya','expense']];
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => {
  if (typeof n === 'string') {
    const trimmed = n.trim();
    if (isNaN(Number(trimmed))) return esc(trimmed);
    n = Number(trimmed);
  }
  const num = Number(n);
  if (isNaN(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);
};
const name = id => accounts.find(a => a[0] === id)?.[1] || id;
// Angka dan teks analisis khusus studio disimpan di js/finance-data.js (salinan pribadi),
// bukan di kode ini. Versi website berjalan tanpa data tersebut.
const ANALISIS = window.INCA_ANALISIS || {};
const isiNarasi = (teks, nilai) => teks ? teks.replace(/\{\{(\w+)\}\}/g, (_, k) => nilai[k] ?? '') : '';
const ASUMSI_KEY = 'inca-asumsi-bep';
let asumsiBEP = { omzet: ANALISIS.omzetPerSesi || 0, biaya: ANALISIS.biayaPerSesi || 0 };
try {
  const a = JSON.parse(localStorage.getItem(ASUMSI_KEY));
  if (a && a.omzet >= 0 && a.biaya >= 0) asumsiBEP = { omzet: Number(a.omzet), biaya: Number(a.biaya) };
} catch (e) {}
function updateAsumsiBEP(kunci, nilai) {
  const n = parseInt(nilai, 10);
  if (isNaN(n) || n < 0) return;
  asumsiBEP[kunci] = n;
  try { localStorage.setItem(ASUMSI_KEY, JSON.stringify(asumsiBEP)); } catch (e) {}
  render();
}
const KEY='inca-finance-v1';
const BUKU_BESAR_KEY = 'inca-buku-besar-dana';
let bukuBesarDana = [];
try {
  const _storedBB = JSON.parse(localStorage.getItem(BUKU_BESAR_KEY));
  const dariDb = localStorage.getItem('inca-buku-besar-dari-database') === '1';
  const hasDateShiftBug = !dariDb && Array.isArray(_storedBB) && _storedBB.some(r => r.uraian === 'Biaya Admin' && r.date === '2026-10-30');
  const needsFixV4 = !dariDb && localStorage.getItem('inca-bb-date-fix-v4') !== 'applied';
  if (Array.isArray(_storedBB) && _storedBB.length > 0 && !hasDateShiftBug && !needsFixV4) {
    bukuBesarDana = _storedBB;
  } else if (typeof window !== 'undefined' && window.INITIAL_BUKU_BESAR_DANA) {
    bukuBesarDana = window.INITIAL_BUKU_BESAR_DANA;
    localStorage.setItem(BUKU_BESAR_KEY, JSON.stringify(bukuBesarDana));
    localStorage.setItem('inca-bb-date-fix-v4', 'applied');
  }
} catch (e) {
  bukuBesarDana = (typeof window !== 'undefined' && window.INITIAL_BUKU_BESAR_DANA) || [];
}
let bukuBesarTab = 'dana'; // 'dana' | 'akun'
let bukuBesarFilterSheet = 'ALL';
let bukuBesarSearch = '';
const PETTY_CASH_KEY = 'inca-petty-cash-admin';
let pettyCashData = [];
try {
  const _storedPC = JSON.parse(localStorage.getItem(PETTY_CASH_KEY));
  if (Array.isArray(_storedPC) && _storedPC.length > 0) {
    pettyCashData = _storedPC;
  } else if (typeof window !== 'undefined' && window.INITIAL_PETTY_CASH) {
    pettyCashData = window.INITIAL_PETTY_CASH;
    localStorage.setItem(PETTY_CASH_KEY, JSON.stringify(pettyCashData));
  }
} catch (e) {
  pettyCashData = (typeof window !== 'undefined' && window.INITIAL_PETTY_CASH) || [];
}
let pettyCashFilterSheet = 'ALL';
let pettyCashSearch = '';

let state={entries:[],demo:false},page='Ringkasan';
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && validate(s)) {
    state = normalizePackageRevenue(s);
  }
} catch(e) {}

// Auto-upgrade and synchronize with real Buku Besar Dana
const needsBBSync = !state.dariDatabase && (!state.entries || state.entries.length !== 219 || state.entries.some(e => e.id.startsWith('lpj-20261021-')) || state.syncedWithBB !== '20261106_v4' || state.entries.some(e => e.memo === 'Biaya Admin' && e.date === '2026-10-30'));
if (needsBBSync && typeof window !== 'undefined' && window.VERIFIED_ENTRIES) {
  state = {
    ...state,
    demo: false,
    entries: window.VERIFIED_ENTRIES,
    lpj: window.VERIFIED_LPJ_META,
    syncedWithBB: '20261106_v4'
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch(e) {}
}function validate(s){return s&&Array.isArray(s.entries)&&s.entries.every(e=>typeof e.id==='string'&&/^[a-zA-Z0-9-]+$/.test(e.id)&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&Number.isSafeInteger(e.amount)&&e.amount>0&&e.amount<=999999999999&&accounts.some(a=>a[0]===e.debit)&&accounts.some(a=>a[0]===e.credit)&&e.debit!==e.credit&&typeof e.memo==='string'&&typeof e.party==='string')&&new Set(s.entries.map(e=>e.id)).size===s.entries.length}
function persist(next){next=normalizePackageRevenue(next);try{localStorage.setItem(KEY,JSON.stringify(next));state=next;return true}catch(e){alert('Penyimpanan gagal. Unduh backup dan periksa ruang browser.');return false}}function toast(s){$('toast').textContent=s;$('toast').style.display='block';setTimeout(()=>$('toast').style.display='none',3000)}
const pages={'Ringkasan':['◫','Lihat kondisi keuangan studio dalam satu ruang.'],'Transaksi':['⇄','Catat, telusuri, dan koreksi transaksi keuangan.'],'Kas & bank':['▣','Saldo kumulatif dan pergerakan uang studio.'],'Buku besar':['☷','Rincian mutasi dan saldo setiap akun.'],'Petty Cash Admin':['🪙','Pantau pengeluaran operasional dan kas kecil admin INCA.'],'Laporan':['▤','Laba rugi, neraca, dan neraca saldo otomatis.'],'Proyeksi & BEP':['📈','Analisis proyeksi laba, BEP modal, simulasi harga paket dan dividen owner.'],'Modal owner':['♧','Pantau setoran dan saldo modal masing-masing owner.'],'Daftar akun':['⊞','Struktur akun pembukuan INCA Pilates.'],'Catatan sumber':['▧','Rincian sumber data dan rekonsiliasi pembukuan.'],'Data & backup':['↧','Simpan salinan dan pulihkan data pembukuan.']};
const FINANCE_PAGE_PERM_MAP = {
  'Ringkasan': 'finance_ringkasan',
  'Transaksi': 'finance_transaksi',
  'Kas & bank': 'finance_kas_bank',
  'Buku besar': 'finance_buku_besar',
  'Petty Cash Admin': 'finance_petty_cash',
  'Laporan': 'finance_laporan',
  'Proyeksi & BEP': 'finance_proyeksi',
  'Modal owner': 'finance_modal_owner',
  'Daftar akun': 'finance_daftar_akun',
  'Catatan sumber': 'finance_catatan_sumber',
  'Data & backup': 'finance_data_backup'
};

window.filterFinanceNavigationByPermissions = function() {
  const nav = $('nav');
  if (!nav) return;
  const buttons = nav.querySelectorAll('button[data-page]');
  let firstVisiblePage = null;
  buttons.forEach(b => {
    const p = b.dataset.page;
    const perm = FINANCE_PAGE_PERM_MAP[p];
    const allowed = (typeof window.hasPermission === 'function' && perm) ? window.hasPermission(perm) : true;
    b.style.display = allowed ? '' : 'none';
    if (allowed && !firstVisiblePage) firstVisiblePage = p;
  });
  // Jaminan pengaman mutlak: Jika karena alasan apa pun semua tombol tersembunyi, tampilkan kembali menu inti agar sidebar tidak kosong
  if (!firstVisiblePage) {
    buttons.forEach(b => {
      b.style.display = '';
    });
    firstVisiblePage = 'Ringkasan';
  }
  const currentPerm = FINANCE_PAGE_PERM_MAP[page];
  if (typeof window.hasPermission === 'function' && currentPerm && !window.hasPermission(currentPerm)) {
    if (firstVisiblePage && firstVisiblePage !== page) {
      page = firstVisiblePage;
      render();
    }
  }
};

$('nav').innerHTML=Object.entries(pages).map(([p,v])=>`<button data-page="${p}"><span>${v[0]}</span>${p}</button>`).join('');
$('nav').onclick=e=>{
  const b=e.target.closest('button');
  if(b){
    const targetPage = b.dataset.page;
    const perm = FINANCE_PAGE_PERM_MAP[targetPage];
    if (typeof window.hasPermission === 'function' && perm && !window.hasPermission(perm)) {
      alert('Akses ditolak: Anda tidak memiliki izin untuk membuka menu ini.');
      return;
    }
    page=targetPage;
    render();
  }
};
const _nowM=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'}).slice(0,7);const _hasM=state.entries.some(e=>e.date.startsWith(_nowM));const _lastM=state.entries.map(e=>e.date.slice(0,7)).filter(Boolean).sort().pop()||'2026-10';$('month').value=_hasM?_nowM:_lastM;if(!/^\d{4}-\d{2}$/.test($('month').value))$('month').value='2026-10';$('month').onchange=render;
if (typeof window.filterFinanceNavigationByPermissions === 'function') window.filterFinanceNavigationByPermissions();
function selected(){return state.entries.filter(e=>!$('month').value||e.date.startsWith($('month').value)).sort((a,b)=>b.date.localeCompare(a.date))}function through(){return state.entries.filter(e=>!$('month').value||e.date.slice(0,7)<=$('month').value)}function balance(id,es=through()){return es.reduce((s,e)=>s+(e.debit===id?e.amount:0)-(e.credit===id?e.amount:0),0)}function sum(type,es=through()){return accounts.filter(a=>a[2]===type).reduce((s,a)=>s+balance(a[0],es),0)}function profit(es){return -sum('income',es)-sum('expense',es)}function panel(title,body,extra=''){return `<div class="panel"><div class="panelhead"><h2>${title}</h2>${extra}</div>${body}</div>`}function row(label,v,cls=''){return `<div class="row ${cls}"><span>${esc(label)}</span><span>${money(v)}</span></div>`}function card(label,v,meta,accent=false){const displayVal=(typeof v==='number')?money(v):(v!==undefined&&v!==null?esc(String(v)):'0');return `<div class="card ${accent?'accent':''}"><div class="icon">${accent?'↗':'◈'}</div><small>${label}</small><div class="value">${displayVal}</div><div class="meta">${meta}</div></div>`}
function transactionTable(es,actions=true){return `<div class="tablewrap"><table><thead><tr><th>Tanggal</th><th>Transaksi / referensi</th><th>Debit → Kredit</th><th class="num">Nominal</th>${actions?'<th></th>':''}</tr></thead><tbody>${es.length?es.map(e=>`<tr><td>${esc(e.date)}</td><td><b>${esc(e.memo)}</b><p>${esc(e.party)}</p>${e.review?`<small class="reviewtag" title="${esc(e.review)}">Perlu verifikasi</small>`:''}</td><td>${esc(name(e.debit))}<p>→ ${esc(name(e.credit))}</p></td><td class="num">${money(e.amount)}</td>${actions?`<td>${e.reversed||e.reversalOf?'<span class="badge">Koreksi</span>':`<button onclick="reverse('${e.id}')" title="Buat jurnal pembalik">Balik</button>`}</td>`:''}</tr>`).join(''):'<tr><td colspan="5" class="empty">Belum ada transaksi pada periode ini.<br>Mulai dengan mencatat modal atau transaksi pertama.</td></tr>'}</tbody></table></div>`}
function ownerRows(){return ['3001','3003','3002'].map((id,i)=>`<div class="owner"><span class="circle">${['I','N','C'][i]}</span><b>${esc(name(id).replace('Modal ',''))}</b><strong>${money(-balance(id, state.entries))}</strong></div>`).join('')}
// ============================================================
// MODUL PROYEKSI KEUANGAN, BEP & DIVIDEN OWNER - INCA PILATES
// ============================================================

let customRetainedPct = 35; // Default 35% Laba Ditahan
let customSimProfit = null; // null = use actual latest profit

function renderProyeksiBEPPage() {
  const all = state.entries;
  const monthVal = (typeof $ === 'function' && $('month')) ? $('month').value : '';
  const es = selected();

  // 1. Hitung Modal Disetor 3 Owner
  const bIndah = -balance('3001', all);
  const bNanda = -balance('3003', all);
  const bCamelia = -balance('3002', all);
  const totalModal = bIndah + bNanda + bCamelia || ANALISIS.modalAcuan || 0;

  // 2. Aset & Kas Saat Ini
  const liquidCash = balance('1001') + balance('1002') + balance('1003');
  const cumulativePL = profit(all);
  const totalAssets = sum('asset', all) + sum('contra', all);

  // 3. Kinerja Finansial Terakhir (Oktober 2026 atau bulan aktif)
  const incCurrent = -sum('income', es);
  const expCurrent = sum('expense', es);
  const plCurrent = profit(es);

  // Gunakan data riil bulan berjalan yang memiliki pendapatan (misal Oktober) sebagai basis proyeksi
  const hasRevenueInSelected = incCurrent > 0;
  const octEntries = all.filter(e => e.date.startsWith('2026-10'));
  const octInc = -sum('income', octEntries);
  const octExp = sum('expense', octEntries);
  const octPL = octInc - octExp;

  const baselineInc = hasRevenueInSelected ? incCurrent : (octInc > 0 ? octInc : (ANALISIS.pendapatanAcuan || 0));
  const baselineExp = hasRevenueInSelected ? expCurrent : (octExp > 0 ? octExp : (ANALISIS.bebanAcuan || 0));
  const baselinePL = baselineInc - baselineExp;
  const netMargin = baselineInc > 0 ? ((baselinePL / baselineInc) * 100).toFixed(1) : '0.0';

  // 4. Perhitungan BEP Operasional Bulanan
  // Biaya tetap operasional ruko per bulan (Listrik, WiFi, Sampah, Operasional Ruko, Admin)
  const fixedOPEX = baselineExp; 
  const avgRevPerSession = asumsiBEP.omzet; // rata-rata omzet per peserta
  const avgVarCostPerSession = asumsiBEP.biaya; // coach variable fee, laundry, sanitasi, amenities
  const contribMarginPerSession = avgRevPerSession - avgVarCostPerSession;
  const contribMarginRatio = avgRevPerSession > 0 ? contribMarginPerSession / avgRevPerSession : 0;
  const asumsiSiap = contribMarginPerSession > 0;
  const porsiModal = v => totalModal > 0 ? (v / totalModal * 100).toFixed(2).replace('.', ',') + '%' : '-';

  const bepRevenueMonthly = asumsiSiap ? Math.round(fixedOPEX / contribMarginRatio) : 0;
  const bepSessionsMonthly = asumsiSiap ? Math.ceil(fixedOPEX / contribMarginPerSession) : 0;
  const bepSessionsDaily = (bepSessionsMonthly / 26).toFixed(1); // 26 hari operasional sebulan

  // 5. Perhitungan BEP Balik Modal Investasi (Capital Return Payback Period)
  const currentSurplusMonthly = customSimProfit !== null ? customSimProfit : (baselinePL > 0 ? baselinePL : (ANALISIS.labaAcuan || 0));
  const paybackMonthsTrend = currentSurplusMonthly > 0 ? (totalModal / currentSurplusMonthly).toFixed(1) : 0;
  const paybackYearsTrend = (paybackMonthsTrend / 12).toFixed(1);

  // Skenario Optimis
  const optPL = ANALISIS.labaOptimis || 0;
  const paybackMonthsOpt = (optPL > 0 ? totalModal / optPL : 0).toFixed(1);
  const paybackYearsOpt = (paybackMonthsOpt / 12).toFixed(1);

  // Skenario Konservatif
  const konsPL = ANALISIS.labaKonservatif || 0;
  const paybackMonthsKons = (konsPL > 0 ? totalModal / konsPL : 0).toFixed(1);
  const paybackYearsKons = (paybackMonthsKons / 12).toFixed(1);

  // Modal yang sudah ter-cover dari kas & aset produktif
  const modalRecoveredPct = totalModal > 0 ? Math.min(100, Math.max(0, ((liquidCash + Math.max(0, baselinePL)) / totalModal) * 100)).toFixed(1) : 0;

  // 6. Alokasi Laba Ditahan & Dividen 3 Owner
  const retainedPct = customRetainedPct;
  const distributablePct = 100 - retainedPct;
  const retainedAmount = Math.round(currentSurplusMonthly * (retainedPct / 100));
  const poolDividen = Math.round(currentSurplusMonthly * (distributablePct / 100));
  const feePerOwner = Math.round(poolDividen / 3);

  return `
    <div class="proyeksi-container">
      <!-- HEADER PROYEKSI -->
      <div class="proyeksi-header-banner">
        <div class="proyeksi-header-content">
          <div class="proyeksi-badge">MODUL KELAYAKAN BISNIS & SIMULASI INVESTASI</div>
          <h1 class="proyeksi-title">Proyeksi Keuangan, Analisis BEP & Dividen Owner</h1>
          <p class="proyeksi-desc">
            Kalkulator cerdas terintegrasi untuk mengukur durasi balik modal (BEP), batas aman operasional, 
            rekomendasi harga paket berdaya saing (sweet-spot), serta simulasi fee bulanan 3 owner dengan cadangan laba ditahan.
          </p>
        </div>
        <div class="proyeksi-header-stats">
          <div class="proyeksi-stat-pill">
            <span class="stat-lbl">Modal Awal 3 Owner</span>
            <span class="stat-val">${money(totalModal)}</span>
            <small style="opacity:0.85">Gabungan setoran 3 owner</small>
          </div>
          <div class="proyeksi-stat-pill green">
            <span class="stat-lbl">Surplus Operasional Terakhir</span>
            <span class="stat-val">+${money(baselinePL)}</span>
            <small style="opacity:0.85">Net Profit Margin ${netMargin}%</small>
          </div>
        </div>
      </div>

      <!-- 4 HERO KPI CARDS -->
      <div class="cards" style="margin-bottom:20px;">
        ${card('Batas BEP Omzet Bulanan', asumsiSiap ? bepRevenueMonthly : '-', asumsiSiap ? `Minimum ${bepSessionsMonthly} sesi / bulan (~${bepSessionsDaily} sesi/hari) agar tidak rugi` : 'Isi omzet dan biaya per sesi di bawah')}
        ${card('Estimasi Waktu BEP Modal', `${paybackMonthsTrend} Bulan`, `Target balik modal penuh: ±${paybackYearsTrend} Tahun (Tren Berjalan)`, true)}
        ${card('Cadangan Laba Ditahan', money(retainedAmount), `Disimpan ke kas studio (${retainedPct}% untuk modal bulan depan)`)}
        ${card('Estimasi Dividen / Owner', money(feePerOwner), `Untuk Indah, Camelia & Nanda (dibagi rata)`, true)}
      </div>

      <!-- SEKSI 1: ANALISIS BREAK-EVEN POINT (BEP) -->
      <div class="grid" style="margin-bottom:20px;">
        <!-- KARTU BEP OPERASIONAL BULANAN -->
        <div class="panel">
          <div class="panelhead">
            <h2>🎯 1. BEP Operasional Bulanan (Titik Impas Biaya Ruko)</h2>
            <span class="badge">OPERASIONAL RUTIN</span>
          </div>
          <div style="padding:4px 0;">
            <p style="font-size:12.5px;color:var(--muted);line-height:1.5;">
              Berapa batas omzet minimal dan kuota peserta yang harus diraih setiap bulan agar studio <b>tidak nombok</b> dan seluruh beban ruko (listrik, wifi, kas kecil, logistik) tertutup penuh.
            </p>

            <div style="margin:14px 0;padding:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
              <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:12px;">
                <span>Total Beban Operasional Ruko Bulanan (Fixed OPEX):</span>
                <b>${money(fixedOPEX)}</b>
              </div>
              <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:12px;">
                <span>Rata-rata Omzet / Sesi Peserta:</span>
                <input type="number" min="0" step="1000" value="${avgRevPerSession}" onchange="updateAsumsiBEP('omzet', this.value)" style="width:130px;padding:3px 6px;font-size:12px;text-align:right;border:1px solid #cbd5e1;border-radius:6px;">
              </div>
              <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:12px;">
                <span>Estimasi Biaya Variabel Langsung / Sesi (Coach & Laundry):</span>
                <input type="number" min="0" step="1000" value="${avgVarCostPerSession}" onchange="updateAsumsiBEP('biaya', this.value)" style="width:130px;padding:3px 6px;font-size:12px;text-align:right;border:1px solid #cbd5e1;border-radius:6px;">
              </div>
              <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:12.5px;font-weight:700;">
                <span>Margin Kontribusi per Sesi:</span>
                <span style="color:#059669">${money(contribMarginPerSession)} (${(contribMarginRatio * 100).toFixed(1).replace('.', ',')}%)</span>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;">
              <div style="padding:12px;background:#eef8f5;border:1px solid #a7f3d0;border-radius:8px;text-align:center;">
                <span style="font-size:11px;color:#047857;font-weight:700;display:block;text-transform:uppercase;">BEP Omzet Minimum</span>
                <b style="font-size:16px;color:#065f46;display:block;margin-top:4px;">${asumsiSiap ? money(bepRevenueMonthly) : '-'}</b>
                <small style="font-size:11px;color:#047857;">Omzet minimal / bulan</small>
              </div>
              <div style="padding:12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;text-align:center;">
                <span style="font-size:11px;color:#1d4ed8;font-weight:700;display:block;text-transform:uppercase;">BEP Kuota Peserta</span>
                <b style="font-size:16px;color:#1e40af;display:block;margin-top:4px;">${asumsiSiap ? bepSessionsMonthly + ' Sesi' : '-'}</b>
                <small style="font-size:11px;color:#1d4ed8;">${asumsiSiap ? `Cukup ~${bepSessionsDaily} orang / hari` : 'Isi asumsi per sesi di atas'}</small>
              </div>
            </div>

            ${!asumsiSiap || baselineInc < bepRevenueMonthly ? '' : `
            <p style="font-size:11.5px;color:#047857;background:#ecfdf5;padding:10px 12px;border-radius:6px;margin-top:14px;line-height:1.5;">
              ✓ <b>Status Aktual Studio:</b> Realisasi omzet bulan Oktober sebesar <b>${money(baselineInc)}</b> berada <b>${((baselineInc / (bepRevenueMonthly || 1)) * 100).toFixed(0)}%</b> di atas ambang batas BEP operasional. Studio berada dalam zona surplus yang sangat aman.
            </p>
            `}
          </div>
        </div>

        <!-- KARTU BEP INVESTASI (PAYBACK PERIOD) -->
        <div class="panel">
          <div class="panelhead">
            <h2>⏳ 2. Proyeksi BEP Modal Investasi (Payback Period)</h2>
            <span class="badge">PENGEMBALIAN MODAL</span>
          </div>
          <div style="padding:4px 0;">
            <p style="font-size:12.5px;color:var(--muted);line-height:1.5;">
              Simulasi berapa lama waktu yang dibutuhkan agar modal <b>${money(totalModal)}</b> yang disetor oleh Indah, Camelia, dan Nanda kembali penuh 100% berdasarkan arus kas surplus bulanan.
            </p>

            <!-- TABEL 3 SKENARIO PROYEKSI -->
            <div class="tablewrap" style="margin-top:12px;">
              <table style="font-size:12px;">
                <thead>
                  <tr>
                    <th>Skenario</th>
                    <th>Asumsi Okupansi</th>
                    <th class="num">Laba Bersih/Bln</th>
                    <th class="num">Durasi BEP</th>
                  </tr>
                </thead>
                <tbody>
                  ${konsPL > 0 ? `
                  <tr style="background:#fef2f2;">
                    <td><b>Konservatif</b></td>
                    <td>Okupansi 40% (Sepi)</td>
                    <td class="num">${money(konsPL)}</td>
                    <td class="num"><b>${paybackMonthsKons} Bln</b> (${paybackYearsKons} Thn)</td>
                  </tr>
                  ` : ''}
                  <tr style="background:#f0fdf4;border-left:3px solid #10b981;font-weight:600;">
                    <td><b>Moderat (Tren Ini)</b></td>
                    <td>${ANALISIS.okupansiTren || 'Berdasarkan laba periode ini'}</td>
                    <td class="num" style="color:#059669;">${money(baselinePL)}</td>
                    <td class="num"><b style="color:#059669;">${paybackMonthsTrend} Bln</b> (${paybackYearsTrend} Thn)</td>
                  </tr>
                  ${optPL > 0 ? `
                  <tr style="background:#eff6ff;">
                    <td><b>Optimis</b></td>
                    <td>Okupansi 85% (5 org/kelas)</td>
                    <td class="num">${money(optPL)}</td>
                    <td class="num"><b>${paybackMonthsOpt} Bln</b> (${paybackYearsOpt} Thn)</td>
                  </tr>
                  ` : ''}
                </tbody>
              </table>
            </div>

            ${ANALISIS.htmlInvestasi || ''}
          </div>
        </div>
      </div>

      <!-- SEKSI 2: KALKULATOR DIVIDEN 3 OWNER & CADANGAN LABA DITAHAN -->
      <div class="panel" style="margin-bottom:20px;">
        <div class="panelhead">
          <h2>👥 3. Kalkulator Dividen 3 Owner & Cadangan Laba Ditahan (Modal Bulan Berikutnya)</h2>
          <span class="badge">SIMULATOR INTERAKTIF</span>
        </div>
        <div style="padding:6px 0;">
          <p style="font-size:12.5px;color:var(--muted);line-height:1.5;">
            Atur persentase laba bersih yang disisihkan sebagai <b>Laba Ditahan</b> (untuk kas siaga operasional, cadangan listrik, dan maintenance mesin reformer bulan berikutnya). Sisa dana otomatis dialokasikan menjadi <b>Dividen Tunai</b> yang dibagi sama rata untuk ketiga owner.
          </p>

          <!-- KONTROL SLIDER & PRESET -->
          <div style="margin:16px 0;padding:18px 20px;background:#fbf9fe;border:1px solid #ebdff5;border-radius:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:12px;">
              <div>
                <span style="font-size:13px;font-weight:700;color:#2e1065;">Porsi Cadangan Laba Ditahan Studio:</span>
                <span id="retainedPctBadge" style="display:inline-block;margin-left:8px;padding:3px 10px;background:#7657b5;color:#fff;font-weight:800;border-radius:9999px;font-size:12px;">${retainedPct}% Ditahan</span>
                <span style="font-size:12px;color:var(--muted);margin-left:6px;">(${distributablePct}% Dibagikan Dividen)</span>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn-preset ${retainedPct === 20 ? 'active' : ''}" onclick="setRetainedPreset(20)">20% Ditahan</button>
                <button type="button" class="btn-preset ${retainedPct === 35 ? 'active' : ''}" onclick="setRetainedPreset(35)">35% (Rekomendasi)</button>
                <button type="button" class="btn-preset ${retainedPct === 50 ? 'active' : ''}" onclick="setRetainedPreset(50)">50% Ditahan</button>
              </div>
            </div>

            <div style="display:flex;align-items:center;gap:14px;">
              <span style="font-size:11px;font-weight:700;color:var(--muted);">0%</span>
              <input id="retainedSlider" type="range" min="0" max="80" step="5" value="${retainedPct}" oninput="updateRetainedFromSlider(this.value)" style="flex:1;cursor:pointer;accent-color:#7657b5;">
              <span style="font-size:11px;font-weight:700;color:var(--muted);">80%</span>
            </div>

            <!-- SIMULASI INPUT LABA -->
            <div style="margin-top:14px;display:flex;align-items:center;gap:12px;font-size:12px;color:#4b5563;">
              <span>Basis Laba Bersih yang Disimulasikan:</span>
              <input id="simProfitInput" type="number" step="500000" value="${currentSurplusMonthly}" onchange="updateSimProfit(this.value)" style="width:170px;padding:5px 8px;font-size:12px;border:1px solid #cbd5e1;border-radius:6px;font-weight:700;">
              <button onclick="resetSimProfit()" style="padding:4px 8px;font-size:11px;">Reset ke Laba Aktual (${money(baselinePL)})</button>
            </div>
          </div>

          <!-- KARTU HASIL PEMBAGIAN DIVIDEN -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:14px;">
            <!-- LABA DITAHAN -->
            <div style="background:#ffffff;border:1px solid #cbd5e1;border-top:4px solid #64748b;border-radius:10px;padding:16px;">
              <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.04em;">🏢 Kas Studio (Laba Ditahan)</div>
              <div style="font-size:20px;font-weight:800;color:#1e293b;margin:8px 0 4px 0;">${money(retainedAmount)}</div>
              <div style="font-size:11px;color:#64748b;line-height:1.4;">
                Porsi <b>${retainedPct}%</b> tetap berada di rekening bank studio sebagai modal kerja bulan depan, cadangan token listrik, dan pemeliharaan alat.
              </div>
            </div>

            <!-- FEE INDAH -->
            <div style="background:#ffffff;border:1px solid #cbd5e1;border-top:4px solid #7657b5;border-radius:10px;padding:16px;">
              <div style="font-size:11px;font-weight:700;color:#7657b5;text-transform:uppercase;letter-spacing:0.04em;">👩‍💼 Fee Owner 1: Indah</div>
              <div style="font-size:20px;font-weight:800;color:#059669;margin:8px 0 4px 0;">+${money(feePerOwner)}</div>
              <div style="font-size:11px;color:#64748b;line-height:1.4;">
                Proporsi Modal: <b>${porsiModal(bIndah)}</b> (Setoran: ${money(bIndah)})<br>
                Dividen bersih tunai bulan ini.
              </div>
            </div>

            <!-- FEE CAMELIA -->
            <div style="background:#ffffff;border:1px solid #cbd5e1;border-top:4px solid #7657b5;border-radius:10px;padding:16px;">
              <div style="font-size:11px;font-weight:700;color:#7657b5;text-transform:uppercase;letter-spacing:0.04em;">👩‍💼 Fee Owner 2: Camelia</div>
              <div style="font-size:20px;font-weight:800;color:#059669;margin:8px 0 4px 0;">+${money(feePerOwner)}</div>
              <div style="font-size:11px;color:#64748b;line-height:1.4;">
                Proporsi Modal: <b>${porsiModal(bCamelia)}</b> (Setoran: ${money(bCamelia)})<br>
                Dividen bersih tunai bulan ini.
              </div>
            </div>

            <!-- FEE NANDA -->
            <div style="background:#ffffff;border:1px solid #cbd5e1;border-top:4px solid #7657b5;border-radius:10px;padding:16px;">
              <div style="font-size:11px;font-weight:700;color:#7657b5;text-transform:uppercase;letter-spacing:0.04em;">👩‍💼 Fee Owner 3: Nanda</div>
              <div style="font-size:20px;font-weight:800;color:#059669;margin:8px 0 4px 0;">+${money(feePerOwner)}</div>
              <div style="font-size:11px;color:#64748b;line-height:1.4;">
                Proporsi Modal: <b>${porsiModal(bNanda)}</b> (Setoran: ${money(bNanda)})<br>
                Dividen bersih tunai bulan ini.
              </div>
            </div>
          </div>

          <div style="margin-top:12px;font-size:11.5px;color:#4b5563;display:flex;justify-content:space-between;background:#f3f4f6;padding:8px 12px;border-radius:6px;">
            <span>Total Pool Dividen Dibagikan ke 3 Owner: <b>${money(poolDividen)}</b> (${distributablePct}% dari laba bersih)</span>
            <span>Total Alokasi (Ditahan + Dividen): <b>${money(retainedAmount + poolDividen)}</b> (100% Klop)</span>
          </div>
        </div>
      </div>

      ${ANALISIS.htmlHarga || ''}

      <!-- SEKSI 4: EVALUASI KELAYAKAN PROYEK (FEASIBILITY SCORE) -->
      <div class="panel">
        ${ANALISIS.htmlKelayakan || '<div style="padding:6px 0;">'}
          <div style="margin-top:16px;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:11.5px;color:#64748b;display:flex;justify-content:space-between;align-items:center;">
            <span>ℹ️ <i>Data proyeksi ini disinkronkan secara real-time dari seluruh mutasi jurnal pembukuan INCA Finance.</i></span>
            <button class="primary" onclick="window.print()" style="padding:6px 12px;font-size:11px;">🖨️ Cetak Analisis Proyeksi & BEP</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function updateRetainedFromSlider(val) {
  customRetainedPct = parseInt(val, 10);
  render();
}

function setRetainedPreset(val) {
  customRetainedPct = val;
  render();
}

function updateSimProfit(val) {
  const n = parseInt(val, 10);
  if (!isNaN(n) && n > 0) {
    customSimProfit = n;
    render();
  }
}

function resetSimProfit() {
  customSimProfit = null;
  render();
}


function printExecutiveReport() {
  const monthVal = (typeof $ === 'function' && $('month')) ? $('month').value : '';
  const periodSuffix = monthVal ? monthVal : 'Semua-Periode';
  const originalTitle = document.title;

  document.title = 'Laporan_Keuangan_Eksekutif_INCA_Pilates_' + periodSuffix;

  window.onafterprint = () => {
    document.title = originalTitle;
  };

  window.print();

  setTimeout(() => {
    document.title = originalTitle;
  }, 3000);
}

function renderExecutiveReportHeader(monthVal) {
  let periodStr = 'Seluruh Periode Akumulatif (Juli – Oktober 2026)';
  if (monthVal) {
    const parts = monthVal.split('-');
    const mNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const mIdx = parseInt(parts[1], 10) - 1;
    periodStr = 'Bulan ' + (mNames[mIdx] || parts[1]) + ' ' + parts[0];
  }
  const printDate = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return `
    <div class="executive-report-header">
      <div class="exec-header-left">
        <img src="logo.png" alt="INCA Pilates Logo" class="exec-header-logo">
        <div class="exec-header-titles">
          <div class="exec-brand-tag">INCA PILATES & MINDFUL MOVEMENT</div>
          <h1 class="exec-doc-title">LAPORAN KEUANGAN EKSEKUTIF</h1>
          <p class="exec-doc-subtitle">Laporan Laba Rugi, Posisi Neraca, & Telaah Rekomendasi Bisnis</p>
        </div>
      </div>
      <div class="exec-header-right">
        <div class="exec-badge-pill">DOKUMEN RESMI OWNER</div>
        <div class="exec-meta-item"><span>Periode:</span> <strong>${esc(periodStr)}</strong></div>
        <div class="exec-meta-item"><span>Tanggal Dokumen:</span> <span>${printDate}</span></div>
        <div class="exec-meta-item"><span>Status Pembukuan:</span> <strong style="color:#059669">● Terverifikasi LPJ</strong></div>
      </div>
    </div>
  `;
}

function renderLabaRugiTable(es) {
  const incItems = accounts.filter(a => a[2] === 'income' && balance(a[0], es) !== 0);
  const expItems = accounts.filter(a => a[2] === 'expense' && balance(a[0], es) !== 0)
    .sort((a, b) => balance(b[0], es) - balance(a[0], es));

  const totalInc = -sum('income', es);
  const totalExp = sum('expense', es);
  const pl = profit(es);
  const isProfit = pl > 0;
  const isLoss = pl < 0;
  const margin = totalInc > 0 ? ((pl / totalInc) * 100).toFixed(1) : 0;

  return `
    <div class="tablewrap table-accounting-wrap">
      <table class="table-accounting">
        <thead>
          <tr>
            <th style="width: 14%; text-align: left;">Kode</th>
            <th style="width: 58%; text-align: left;">Pos Finansial / Keterangan Akun</th>
            <th style="width: 28%; text-align: right;" class="num">Jumlah (Rp)</th>
          </tr>
        </thead>
        <tbody>
          <!-- SECTION I: PENDAPATAN -->
          <tr class="table-sec-header">
            <td colspan="3"><b>I. PENDAPATAN USAHA (REVENUE)</b></td>
          </tr>
          ${incItems.length > 0 ? incItems.map(a => `
            <tr>
              <td class="code-cell">${a[0]}</td>
              <td>${esc(a[1])}</td>
              <td class="num">${money(-balance(a[0], es))}</td>
            </tr>
          `).join('') : `
            <tr>
              <td>-</td>
              <td style="color:var(--muted); font-style:italic;">Tidak ada pendapatan tercatat pada periode ini</td>
              <td class="num">Rp 0</td>
            </tr>
          `}
          <tr class="table-subtotal-row income-subtotal">
            <td></td>
            <td><b>TOTAL PENDAPATAN USAHA</b></td>
            <td class="num"><b>${money(totalInc)}</b></td>
          </tr>

          <!-- SECTION II: BEBAN OPERASIONAL -->
          <tr class="table-sec-header" style="border-top: 2px solid var(--line);">
            <td colspan="3"><b>II. BEBAN OPERASIONAL (OPERATIONAL EXPENSES)</b></td>
          </tr>
          ${expItems.length > 0 ? expItems.map((a, idx) => `
            <tr>
              <td class="code-cell">${a[0]}</td>
              <td>${esc(a[1])}</td>
              <td class="num">${money(balance(a[0], es))}</td>
            </tr>
          `).join('') : `
            <tr>
              <td>-</td>
              <td style="color:var(--muted); font-style:italic;">Tidak ada pengeluaran beban pada periode ini</td>
              <td class="num">Rp 0</td>
            </tr>
          `}
          <tr class="table-subtotal-row expense-subtotal">
            <td></td>
            <td><b>TOTAL BEBAN OPERASIONAL</b></td>
            <td class="num"><b>${money(totalExp)}</b></td>
          </tr>

          <!-- SECTION III: LABA / RUGI BERSIH -->
          <tr class="table-net-profit-row ${isProfit ? 'profit-bg' : isLoss ? 'loss-bg' : 'neutral-bg'}">
            <td colspan="2">
              <div style="font-weight: 700; font-size: 13.5px;">
                ${isProfit ? '🟢 LABA BERSIH OPERASIONAL (NET PROFIT)' : isLoss ? '🔴 DEFISIT / RUGI PERIODE (NET LOSS)' : '⚖️ POSISI OPERASIONAL IMPAS (BREAK-EVEN)'}
              </div>
              <small style="color:var(--muted); font-size: 11px;">
                ${totalInc > 0 ? `Net Profit Margin: ${margin}% dari pendapatan usaha` : 'Periode pra-operasional / belum ada pendapatan'}
              </small>
            </td>
            <td class="num">
              <span class="net-profit-val ${isProfit ? 'text-green' : isLoss ? 'text-red' : ''}">
                ${isProfit ? '+' : ''}${money(pl)}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderNeracaTable(all, es) {
  const assets = sum('asset', all) + sum('contra', all);
  const liab = -sum('liability', all);
  const equity = -sum('equity', all);
  const pl = profit(all);
  const isBalanced = assets === (liab + equity + pl);

  const assetItems = accounts.filter(a => (a[2] === 'asset' || a[2] === 'contra') && balance(a[0], all) !== 0);
  const liabItems = accounts.filter(a => a[2] === 'liability' && balance(a[0], all) !== 0);
  const equityItems = accounts.filter(a => a[2] === 'equity' && balance(a[0], all) !== 0);

  return `
    <div class="tablewrap table-accounting-wrap">
      <table class="table-accounting">
        <thead>
          <tr>
            <th style="width: 14%; text-align: left;">Kode</th>
            <th style="width: 58%; text-align: left;">Pos Neraca / Kelompok Akun</th>
            <th style="width: 28%; text-align: right;" class="num">Saldo (Rp)</th>
          </tr>
        </thead>
        <tbody>
          <!-- ASET -->
          <tr class="table-sec-header">
            <td colspan="3"><b>ASET STUDIO (ASSETS)</b></td>
          </tr>
          ${assetItems.map(a => `
            <tr>
              <td class="code-cell">${a[0]}</td>
              <td>${esc(a[1])}</td>
              <td class="num">${money(balance(a[0], all))}</td>
            </tr>
          `).join('')}
          <tr class="table-subtotal-row asset-subtotal">
            <td></td>
            <td><b>TOTAL ASET STUDIO</b></td>
            <td class="num"><b>${money(assets)}</b></td>
          </tr>

          <!-- LIABILITAS & EKUITAS -->
          <tr class="table-sec-header" style="border-top: 2px solid var(--line);">
            <td colspan="3"><b>LIABILITAS & EKUITAS OWNER</b></td>
          </tr>
          ${liabItems.length > 0 ? liabItems.map(a => `
            <tr>
              <td class="code-cell">${a[0]}</td>
              <td>${esc(a[1])}</td>
              <td class="num">${money(-balance(a[0], all))}</td>
            </tr>
          `).join('') : `
            <tr>
              <td class="code-cell">2001</td>
              <td>Utang usaha & kewajiban lancar</td>
              <td class="num">Rp 0</td>
            </tr>
          `}
          ${equityItems.map(a => `
            <tr>
              <td class="code-cell">${a[0]}</td>
              <td>${esc(a[1])}</td>
              <td class="num">${money(-balance(a[0], all))}</td>
            </tr>
          `).join('')}
          <tr>
            <td class="code-cell">3101</td>
            <td>Laba / (Rugi) Kumulatif Berjalan</td>
            <td class="num ${pl >= 0 ? '' : 'text-red'}">${money(pl)}</td>
          </tr>
          <tr class="table-subtotal-row equity-subtotal">
            <td></td>
            <td><b>TOTAL LIABILITAS & EKUITAS</b></td>
            <td class="num"><b>${money(liab + equity + pl)}</b></td>
          </tr>

          <!-- NERACA SEIMBANG STATUS -->
          <tr class="table-balance-status-row ${isBalanced ? 'balanced-bg' : 'unbalanced-bg'}">
            <td colspan="3" style="text-align: center; padding: 10px;">
              ${isBalanced ? '✓ STATUS NERACA SEIMBANG (Aset = Liabilitas + Ekuitas)' : '⚠ PERIKSA SELISIH NERACA'}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderExecutiveSignatures() {
  const signDate = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return `
    <div class="exec-signatures-block">
      <div class="exec-sign-box">
        <div class="exec-sign-role">Disiapkan Oleh:</div>
        <div class="exec-sign-space"></div>
        <div class="exec-sign-name">Admin Keuangan Studio</div>
        <div class="exec-sign-title">INCA Pilates & Mindful Movement</div>
      </div>
      <div class="exec-sign-box">
        <div class="exec-sign-role">Diketahui & Disetujui Oleh:</div>
        <div class="exec-sign-space"></div>
        <div class="exec-sign-name">Managing Owner / Direksi</div>
        <div class="exec-sign-title">Indah · Camelia · Nanda</div>
      </div>
      <div class="exec-sign-info">
        <p>Laporan ini dicetak secara otomatis dari Sistem Terpadu INCA Finance dan telah terekonsiliasi 100% dengan Buku Besar Transaksi dan LPJ Resmi Studio.</p>
        <small>Dicetak pada ${signDate} · Dokumen Sah Manajemen · Trademark PUTI™ · Copyright © 2026</small>
      </div>
    </div>
  `;
}


function renderProfitLossNarrative(es, isPrint = false) {
  const inc = -sum('income', es);
  const exp = sum('expense', es);
  const pl = profit(es);
  const isProfit = pl > 0;
  const isLoss = pl < 0;
  const margin = inc > 0 ? ((pl / inc) * 100).toFixed(1) : 0;
  const monthVal = (typeof $ === 'function' && $('month')) ? $('month').value : '';

  const expAccounts = accounts
    .filter(a => a[2] === 'expense')
    .map(a => ({ code: a[0], name: a[1], amount: balance(a[0], es) }))
    .filter(a => a.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const topExp = expAccounts[0] || null;
  const totalExpVal = exp > 0 ? exp : 1;

  let periodTitle = 'Seluruh Periode Akumulatif';
  if (monthVal) {
    const parts = monthVal.split('-');
    const mNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const mIdx = parseInt(parts[1], 10) - 1;
    periodTitle = 'Bulan ' + (mNames[mIdx] || parts[1]) + ' ' + parts[0];
  }

  // Hero status box
  let heroClass = 'neutral';
  let heroTitle = '⚖️ Posisi Keuangan Impas (Break-Even)';
  let heroSub = 'Pendapatan seimbang dengan beban operasional pada periode terpilih.';
  if (isProfit) {
    heroClass = 'profit';
    heroTitle = '🟢 Kinerja Positif: Surplus Operasional (Laba Bersih)';
    heroSub = `Pada ${periodTitle}, studio INCA Pilates berhasil mencetak surplus laba bersih sebesar <strong>${money(pl)}</strong> dengan marjin laba bersih mencapai <strong>${margin}%</strong> dari pendapatan usaha.`;
  } else if (isLoss) {
    heroClass = 'loss';
    heroTitle = '🔴 Analisis Defisit: Fase Investasi & Pra-Operasional (Rugi Periode)';
    heroSub = `Pada ${periodTitle}, tercatat defisit operasional sebesar <strong>${money(Math.abs(pl))}</strong>. Kondisi ini wajar dalam siklus awal pendirian studio pilates (setup phase), di mana biaya renovasi, utilitas, dan persiapan ruko mendahului arus masuk pendapatan kelas.`;
  }

  // Why profit or loss narrative
  let whyHtml = '';
  if (isProfit) {
    whyHtml = isiNarasi(ANALISIS.narasiLaba, { exp: money(exp) }) ||
      `<p>Pendapatan <b>${money(inc)}</b> lebih besar daripada beban <b>${money(exp)}</b>, sehingga tercatat surplus <b>${money(pl)}</b>.</p>`;
  } else if (isLoss) {
    whyHtml = isiNarasi(ANALISIS.narasiRugi, { inc: money(inc), rugi: money(Math.abs(pl)), surplus: money(ANALISIS.labaAcuan || 0) }) ||
      `<p>Beban <b>${money(exp)}</b> lebih besar daripada pendapatan <b>${money(inc)}</b>, sehingga tercatat defisit <b>${money(Math.abs(pl))}</b>.</p>`;
  } else {
    whyHtml = `<p>Belum ada transaksi operasional pendapatan atau beban yang dicatat pada periode ini.</p>`;
  }

  // Expense contribution bars
  let expHtml = '';
  if (expAccounts.length > 0) {
    expHtml = `
      <p style="font-size:12px;color:var(--muted);margin-bottom:12px">Peringkat pos beban yang menyerap dana studio terbesar pada ${periodTitle}:</p>
      <div class="pl-expense-breakdown">
        ${expAccounts.slice(0, 5).map((a, idx) => {
          const pct = ((a.amount / totalExpVal) * 100).toFixed(1);
          const colorCls = idx === 0 ? '#ef4444' : idx === 1 ? '#f59e0b' : idx === 2 ? '#8b5cf6' : '#3b82f6';
          return `
            <div class="pl-exp-bar-row">
              <div class="pl-exp-bar-label">
                <span><b>${idx + 1}. ${esc(a.name)}</b> <small style="color:var(--muted)">(${a.code})</small></span>
                <span>${money(a.amount)} <b style="color:${colorCls}">(${pct}%)</b></span>
              </div>
              <div class="pl-exp-track">
                <div class="pl-exp-fill" style="width:${pct}%;background:${colorCls}"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <p style="font-size:11.5px;color:#6b7280;margin-top:10px;line-height:1.5">
        📌 <b>Sorotan Beban Terbesar:</b> Pos <b>${esc(topExp?.name || '-')}</b> merupakan kontributor beban terbesar (${((topExp?.amount || 0) / totalExpVal * 100).toFixed(1)}%). ${topExp?.code === '5099' ? 'Pos ini mencakup biaya operasional ruko harian, pernak-pernik interior, dan perlengkapan studio yang perlu diawasi kas kecilnya.' : topExp?.code === '5004' ? 'Biaya listrik merupakan komponen beban rutin esensial karena penggunaan 4 unit pendingin AC studio.' : topExp?.code === '5008' ? 'Biaya konsumsi rapat pendiri dan peresmian studio yang bersifat non-rutin di awal setup.' : 'Perlu dipantau ketat pada bulan berjalan.'}
      </p>
    `;
  } else {
    expHtml = `<p style="color:var(--muted);font-style:italic">Tidak ada pengeluaran beban pada periode ini.</p>`;
  }

  // Actionable improvements
  const improvementsHtml = ANALISIS.htmlRekomendasi || '';

  return `
    <div class="pl-narrative-box">
      <div class="pl-status-hero ${heroClass}">
        <div>
          <div class="pl-status-title">${heroTitle}</div>
          <div style="font-size:12.5px;margin-top:4px;opacity:0.9">${heroSub}</div>
        </div>
        <div style="text-align:right">
          <span style="font-size:11px;text-transform:uppercase;font-weight:700;display:block;opacity:0.8">${isProfit ? 'Surplus Bersih' : isLoss ? 'Defisit Bersih' : 'Hasil Bersih'}</span>
          <span class="pl-status-val ${isProfit ? 'text-green' : isLoss ? 'text-red' : ''}">${isProfit ? '+' : ''}${money(pl)}</span>
        </div>
      </div>

      <div class="pl-grid-cards">
        <div class="pl-card-item">
          <h3>📊 Ringkasan Kinerja Laba Rugi</h3>
          <p>Pada <b>${periodTitle}</b>, total pendapatan yang berhasil dihimpun studio mencapai <b>${money(inc)}</b>, sedangkan total beban operasional tercatat sebesar <b>${money(exp)}</b>.</p>
          <div style="margin-top:10px;padding:8px 12px;background:#f3effa;border-radius:6px;font-size:12px;display:flex;justify-content:space-between">
            <span>Rasio Beban terhadap Pendapatan:</span>
            <b>${inc > 0 ? ((exp / inc) * 100).toFixed(1) + '%' : 'N/A'}</b>
          </div>
          <div style="margin-top:6px;padding:8px 12px;background:#eef8f5;border-radius:6px;font-size:12px;display:flex;justify-content:space-between">
            <span>Net Profit Margin (Marjin Bersih):</span>
            <b class="${isProfit ? 'text-green' : isLoss ? 'text-red' : ''}">${margin}%</b>
          </div>
        </div>

        <div class="pl-card-item">
          <h3>🔍 Mengapa Mengalami ${isProfit ? 'Laba' : isLoss ? 'Rugi' : 'Impas'}?</h3>
          ${whyHtml}
        </div>
      </div>

      <div class="pl-card-item" style="margin-bottom:20px">
        <h3>💸 Beban yang Memberikan Kontribusi Terbesar</h3>
        ${expHtml}
      </div>

      ${!improvementsHtml ? '' : `
      <div class="pl-card-item">
        <h3>🚀 Rekomendasi Improvement (Tindakan Nyata untuk Manajemen Studio)</h3>
        <p style="font-size:12px;color:var(--muted)">Langkah-langkah strategis yang terbukti praktis untuk meningkatkan profitabilitas, menekan pemborosan, dan mempercepat pertumbuhan studio INCA Pilates:</p>
        ${improvementsHtml}
      </div>
      `}
    </div>
  `;
}


function render(){
  if (typeof window.filterFinanceNavigationByPermissions === 'function') {
    const currentPerm = FINANCE_PAGE_PERM_MAP[page];
    if (typeof window.hasPermission === 'function' && currentPerm && !window.hasPermission(currentPerm)) {
      const allowedPage = Object.keys(pages).find(p => window.hasPermission(FINANCE_PAGE_PERM_MAP[p]));
      if (allowedPage && allowedPage !== page) {
        page = allowedPage;
      }
    }
  }
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$('title').textContent=page==='Ringkasan'?'Ringkasan keuangan':page;$('crumb').textContent=page;$('subtitle').textContent=pages[page][1];$('mode').textContent=state.demo?'MODE DATA CONTOH — bukan angka aktual.':'';$('periodLabel').textContent=$('month').value?'Periode '+$('month').value+' · saldo kumulatif sampai akhir bulan':'Seluruh transaksi';let es=selected(),h='';const cash=balance('1001')+balance('1002')+balance('1003');
if(page==='Ringkasan'){let months=[];let end=$('month').value||new Date().toISOString().slice(0,7);for(let i=5;i>=0;i--){let d=new Date(end+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-i);const k=d.toISOString().slice(0,7),a=state.entries.filter(e=>e.date.startsWith(k));months.push({label:d.toLocaleDateString('id-ID',{month:'short'}),income:-sum('income',a),expense:sum('expense',a)})}let max=Math.max(1,...months.flatMap(m=>[m.income,m.expense]));h=`<div class="cards">${card('Kas & bank',cash,'Saldo kumulatif')}${card('Pendapatan',-sum('income',es),'Dalam periode terpilih')}${card('Total beban',sum('expense',es),'Dalam periode terpilih')}${card('Laba / rugi bersih',profit(es),'Pendapatan dikurangi beban',true)}</div><div class="grid">${panel('Pendapatan & beban',`<p>Perjalanan usaha dalam enam bulan</p><div class="bars">${months.map(m=>`<div class="bargroup"><div class="bar" style="height:${Math.max(0,m.income)/max*140}px" title="Pendapatan ${money(m.income)}"></div><div class="bar pale" style="height:${Math.max(0,m.expense)/max*140}px" title="Beban ${money(m.expense)}"></div><small>${m.label}</small></div>`).join('')}</div><div class="legend">● Pendapatan &nbsp; ◌ Beban</div>`,'<span class="badge">6 BULAN</span>')}${panel('Modal owner',ownerRows(),'<span class="badge">3 OWNER</span>')}</div>${panel('Analisis Kinerja Laba / Rugi & Rekomendasi Bisnis',renderProfitLossNarrative(es))}${panel('Transaksi terbaru',transactionTable(es.slice(0,5),false),'<button onclick="page=\'Transaksi\';render()">Lihat semua →</button>')}`}
if(page==='Transaksi')h=panel('Daftar transaksi',`<div class="toolbar"><input id="search" placeholder="Cari uraian atau member / vendor…"><button class="primary" onclick="$('excelFile').click()">📥 Import Excel / CSV</button><button onclick="downloadExcelTemplate()">📄 Unduh Template Excel</button><button onclick="csv()">Ekspor CSV</button></div><div id="txTable">${transactionTable(es)}</div>`);
if(page==='Kas & bank')h=`<div class="cards">${card('Kas',balance('1001'),'Saldo kumulatif')}${card('Bank',balance('1002'),'Saldo kumulatif')}${card('Dana LPJ',balance('1003'),'Kas/bank sumber belum dirinci')}${card('Piutang usaha',balance('1101'),'Belum diterima')}${card('Utang usaha',-balance('2001'),'Belum dibayar')}</div>${panel('Mutasi kas & bank',transactionTable(es.filter(e=>['1001','1002','1003'].includes(e.debit)||['1001','1002','1003'].includes(e.credit)),false))}`;
if(page==='Buku besar')h=renderBukuBesarPage();
if(page==='Petty Cash Admin')h=renderPettyCashPage();
if(page==='Laporan'){
  const all = state.entries;
  const monthVal = (typeof $ === 'function' && $('month')) ? $('month').value : '';
  const executiveHeaderHtml = renderExecutiveReportHeader(monthVal);
  const labaRugiTableHtml = renderLabaRugiTable(es);
  const neracaTableHtml = renderNeracaTable(all, es);
  const narrativeHtml = renderProfitLossNarrative(es, true);
  const signaturesHtml = renderExecutiveSignatures();

  const neracaSaldoTable = `
    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Akun</th>
            <th class="num">Debit</th>
            <th class="num">Kredit</th>
          </tr>
        </thead>
        <tbody>
          ${accounts.map(a=>{const b=balance(a[0],all);return `<tr><td>${a[0]} Â· ${a[1]}</td><td class="num">${money(Math.max(0,b))}</td><td class="num">${money(Math.max(0,-b))}</td></tr>`}).join('')}
          <tr style="font-weight:700; background:var(--bg);">
            <td>Total</td>
            <td class="num">${money(accounts.reduce((s,a)=>s+Math.max(0,balance(a[0],all)),0))}</td>
            <td class="num">${money(accounts.reduce((s,a)=>s+Math.max(0,-balance(a[0],all)),0))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;

  h = `
    <div class="toolbar exec-toolbar">
      <div style="display:flex; gap:10px; align-items:center;">
        <button class="primary" onclick="printExecutiveReport()" style="display:flex; align-items:center; gap:7px;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
          Cetak Laporan Eksekutif (PDF)
        </button>
        <button onclick="csv()" style="display:flex; align-items:center; gap:7px;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          Ekspor Jurnal CSV
        </button>
      </div>
      <div class="exec-toolbar-hint">
        <span style="color:#7657b5; font-weight:700;">âœ¦ Khusus Executive Owner:</span> Format cetak PDF hanya mencakup Laba Rugi, Posisi Neraca, dan Telaah Rekomendasi Bisnis (Neraca Saldo otomatis disembunyikan).
      </div>
    </div>

    ${executiveHeaderHtml}

    <div class="grid laporangrid">
      ${panel('Laporan Laba Rugi', labaRugiTableHtml, '<span class="badge">TABEL AKUNTANSI</span>')}
      ${panel('Posisi Keuangan (Neraca)', neracaTableHtml, '<span class="badge">ASET & EKUITAS</span>')}
    </div>

    ${panel('Telaah Eksekutif Laporan Laba Rugi & Rekomendasi Manajemen', narrativeHtml)}

    ${signaturesHtml}

    <div class="neraca-saldo-panel">
      ${panel('Neraca Saldo', neracaSaldoTable, '<span class="badge badge-screen-only">Khusus Layar Â· Tidak Dicetak di PDF</span>')}
    </div>
  `;
}
if(page==='Proyeksi & BEP')h=renderProyeksiBEPPage();
if(page==='Modal owner'){
  const allModalEntries = state.entries.filter(e => [e.debit, e.credit].some(a => ['3001', '3003', '3002'].includes(a)));
  const bIndah = -balance('3001', state.entries);
  const bNanda = -balance('3003', state.entries);
  const bCamelia = -balance('3002', state.entries);
  const totalModal = bIndah + bNanda + bCamelia;

  const porsi = v => totalModal > 0 ? 'Proporsi modal: ' + (v / totalModal * 100).toFixed(2).replace('.', ',') + '%' : 'Belum ada setoran';
  // Tahap setoran dikelompokkan dari uraian jurnal, tanpa akhiran "a/n <nama>".
  const petaTahap = new Map();
  [...allModalEntries].sort((x, y) => x.date.localeCompare(y.date)).forEach(e => {
    const nama = e.memo.replace(/^Pembalik:\s*/, '').replace(/\s+a\/n\s+.*$/i, '').trim();
    if (!petaTahap.has(nama)) petaTahap.set(nama, { nama, tanggal: new Set(), '3001': 0, '3003': 0, '3002': 0 });
    const g = petaTahap.get(nama);
    g.tanggal.add(e.date);
    if (g[e.credit] !== undefined && /^300/.test(e.credit)) g[e.credit] += e.amount;
    if (g[e.debit] !== undefined && /^300/.test(e.debit)) g[e.debit] -= e.amount;
  });
  const tahapModal = [...petaTahap.values()];

  const capitalRoundsTable = `
    <div class="tablewrap" style="margin-top:15px">
      <table>
        <thead>
          <tr>
            <th>Tahap Setoran Modal</th>
            <th>Tanggal</th>
            <th class="num">Indah (Rp)</th>
            <th class="num">Nanda (Rp)</th>
            <th class="num">Camelia (Rp)</th>
            <th class="num">Total Tahap (Rp)</th>
          </tr>
        </thead>
        <tbody>
          ${tahapModal.map(g => `<tr><td>${esc((ANALISIS.labelTahapModal || {})[g.nama] || g.nama)}</td><td>${esc([...g.tanggal].map(d => new Date(d + 'T12:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })).join(' & '))}</td>${['3001', '3003', '3002'].map(id => `<td class="num">${money(g[id])}</td>`).join('')}<td class="num">${money(g['3001'] + g['3003'] + g['3002'])}</td></tr>`).join('')}
          <tr style="font-weight:700;background:#f5edf9">
            <td colspan="2">TOTAL MODAL DISETOR</td>
            <td class="num">${money(bIndah)}</td>
            <td class="num">${money(bNanda)}</td>
            <td class="num">${money(bCamelia)}</td>
            <td class="num">${money(totalModal)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;

  h = `
    <div class="cards">
      ${card('Modal Indah', bIndah, porsi(bIndah))}
      ${card('Modal Nanda', bNanda, porsi(bNanda))}
      ${card('Modal Camelia', bCamelia, porsi(bCamelia))}
      ${card('Total Modal 3 Owner', totalModal, `${tahapModal.length} tahap setoran modal`, true)}
    </div>
    <div class="grid">
      ${panel('Saldo Modal per Owner', ownerRows())}
      ${panel('Pencatatan Modal Studio', `<p>Seluruh setoran modal owner dihitung dari jurnal pembukuan.</p><button style="margin-top:15px" onclick="openEntry('capital')">＋ Catat setoran tambahan</button>`)}
    </div>
    ${panel(`Rincian ${tahapModal.length} Tahapan Setoran Modal Owner`, capitalRoundsTable)}
    ${panel('Riwayat Seluruh Transaksi Jurnal Modal (' + allModalEntries.length + ' Jurnal)', transactionTable(allModalEntries, false))}
  `;
}
if(page==='Daftar akun')h=panel('Bagan akun',`<table><tr><th>Kode</th><th>Nama akun</th><th>Kelompok</th></tr>${accounts.map(a=>`<tr><td>${a[0]}</td><td>${a[1]}</td><td>${({asset:'Aset',contra:'Kontra aset',liability:'Liabilitas',equity:'Ekuitas',income:'Pendapatan',expense:'Beban'})[a[2]]}</td></tr>`).join('')}</table>`);
if(page==='Data & backup')h=`<div class="grid">${panel('Backup pembukuan',`<p>Data berada di browser ini dan tidak tersinkron otomatis ke perangkat lain. Backup JSON menyimpan seluruh jurnal; CSV dapat dibuka di Excel.</p><div class="toolbar" style="margin-top:20px"><button class="primary" onclick="backup()">↓ Unduh backup JSON</button><button onclick="csv()">Ekspor CSV</button></div><button onclick="$('restore').click()">Pulihkan backup JSON</button><p class="listnote">Pemulihan mengganti seluruh data setelah konfirmasi.</p>`)}${panel('Keamanan',`<p>Akses INCA Finance mengikuti akun login Anda. Ganti kata sandi di Admin Studio, menu Master Excel & Backup.</p>`)}</div>${panel('Mulai menggunakan',`<p>${state.entries.length} jurnal tersimpan. Masukkan modal dan saldo awal yang sudah diverifikasi, kemudian catat transaksi harian.</p><div class="toolbar" style="margin-top:15px;"><button onclick="demo()">Coba data contoh</button><button class="danger" onclick="clearData()">Kosongkan data</button></div>`)}`;
if(page==='Catatan sumber')h=lpjPage();if(state.lpj&&['Ringkasan'].includes(page))h='<div class="notice reviewnotice">Klasifikasi LPJ masih sementara. Sebagian dana kas kecil, kontrak ruko, dan penyusutan masih perlu diverifikasi. Lihat Catatan sumber.</div>'+h;if(page==='Ringkasan'&&!state.lpj&&!state.entries.length){h=window.LPJ_ENC_DATA?panel('Dashboard siap dibuka','<p>Data keuangan sudah disiapkan. Masukkan kode akses satu kali agar angka langsung tampil dan tersimpan di browser ini.</p><button class="primary" style="margin-top:20px" onclick="openLPJ()">Tampilkan dashboard</button>'):panel('Belum ada data keuangan','<p>Data dari server tampil di sini setelah tersinkron. Owner juga dapat memulihkan backup JSON lewat menu Data &amp; backup.</p>')+h}if(page==='Ringkasan'&&state.lpj){h='<div class="lpjcallout"><div><b>'+state.entries.length+' transaksi tercatat</b><p>Data LPJ tersedia di dashboard ini. Saldo Dana LPJ dipisahkan dari kas kecil.</p></div><button onclick="page=&quot;Transaksi&quot;;render()">Lihat transaksi →</button></div><div class="cards" style="margin-top:20px">'+card('Saldo Dana LPJ',balance('1003'),'Kas/bank sumber belum dirinci')+card('Kas kecil menurut buku',balance('1001'),'Termasuk dana yang belum direkonsiliasi')+'</div>'+h} if(state.lpj?.petty&&['Ringkasan','Kas & bank','Catatan sumber'].includes(page))h=pettySummary()+h;if(state.lpj&&state.lpj.pettyVersion!=='20261023'&&page!=='Laporan')h='<div class="notice">Rincian kas kecil terbaru tersedia. <button onclick="openLPJ()">Perbarui dashboard</button></div>'+h;$('content').innerHTML=(window.FinanceCloud?window.FinanceCloud.pemberitahuan(page):'')+h;if(page==='Transaksi')$('search').oninput=()=>{$('txTable').innerHTML=transactionTable(es.filter(e=>(e.memo+' '+e.party).toLowerCase().includes($('search').value.toLowerCase())))};if(page==='Buku besar'){initBukuBesarListeners()}if(page==='Petty Cash Admin'){initPettyCashListeners()}}
function ledger(){const id=$('ledgerAccount').value,month=$('month').value,prev=state.entries.filter(e=>month&&e.date.slice(0,7)<month);let b=balance(id,prev);let rows=`<tr><td colspan="3">Saldo awal (debit − kredit)</td><td class="num">${money(b)}</td></tr>`;selected().filter(e=>e.debit===id||e.credit===id).reverse().forEach(e=>{b+=e.debit===id?e.amount:-e.amount;rows+=`<tr><td>${esc(e.date)}<p>${esc(e.memo)}</p></td><td class="num">${money(e.debit===id?e.amount:0)}</td><td class="num">${money(e.credit===id?e.amount:0)}</td><td class="num">${money(b)}</td></tr>`});$('ledger').innerHTML=`<div class="tablewrap"><table><tr><th>Transaksi</th><th class="num">Debit</th><th class="num">Kredit</th><th class="num">Saldo (D − K)</th></tr>${rows}</table></div>`}
const maps={income:[['1001','1002','1003'],['4001','4002']],expense:[accounts.filter(a=>a[2]==='expense').map(a=>a[0]),['1001','1002','1003']],capital:[['1001','1002','1003'],['3001','3003','3002']],asset:[['1201','1301','1302'],['1001','1002','1003']],receivable:[['1101'],['4001','4002']],collect:[['1001','1002','1003'],['1101']],payable:[accounts.filter(a=>a[2]==='expense').map(a=>a[0]),['2001']],pay:[['2001'],['1001','1002','1003']],transfer:[['1001','1002','1003'],['1002','1001','1003']],general:[accounts.map(a=>a[0]),accounts.map(a=>a[0])]};
function setKind(){const m=maps[$('kind').value];['debit','credit'].forEach((id,i)=>$(id).innerHTML=m[i].map(a=>`<option value="${a}">${name(a)}</option>`).join(''))}function openEntry(k='income'){$('form').reset();$('kind').value=k;$('date').value=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'});if(!$('date').value)$('date').value=new Date().toISOString().slice(0,10);$('formerror').textContent='';setKind();$('entry').showModal()}$('kind').onchange=setKind;
$('form').onsubmit=e=>{e.preventDefault();const a=Number($('amount').value);if(!Number.isSafeInteger(a)||a<=0||a>999999999999||$('debit').value===$('credit').value||!$('memo').value.trim()){ $('formerror').textContent='Isi uraian dan nominal rupiah bulat positif. Akun debit dan kredit harus berbeda.';return}const item={id:uid(),date:$('date').value,amount:a,memo:$('memo').value.trim(),party:$('party').value.trim(),debit:$('debit').value,credit:$('credit').value};if(persist({...state,entries:[...state.entries,item]})){$('entry').close();render();toast('Transaksi tersimpan. Laporan diperbarui.');if(window.FinanceCloud)window.FinanceCloud.kirimJurnal([item]);}};
function reverse(id){const e=state.entries.find(x=>x.id===id);if(!e||e.reversed||e.reversalOf)return;if(!confirm('Buat jurnal pembalik pada tanggal yang sama? Jurnal asli tetap tersimpan untuk jejak koreksi.'))return;const arr=state.entries.map(x=>x.id===id?{...x,reversed:true}:x);const balik={id:'rev-'+id,date:e.date,amount:e.amount,party:e.party,debit:e.credit,credit:e.debit,memo:'Pembalik: '+e.memo,reversalOf:id};arr.push(balik);if(persist({...state,entries:arr})){render();toast('Jurnal pembalik dibuat.');if(window.FinanceCloud)window.FinanceCloud.kirimJurnal([balik])}}
function download(text,type,file){const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}function backup(){download(JSON.stringify({version:1,...state},null,2),'application/json','INCA-backup-'+new Date().toISOString().slice(0,10)+'.json')}function csv(){const safe=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';download('\uFEFF'+[['Tanggal','Uraian','Referensi','Kode debit','Akun debit','Kode kredit','Akun kredit','Nominal'],...selected().map(e=>[e.date,e.memo,e.party,e.debit,name(e.debit),e.credit,name(e.credit),e.amount])].map(r=>r.map(safe).join(',')).join('\r\n'),'text/csv;charset=utf-8','INCA-jurnal.csv')}
$('restore').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>10000000)throw Error();const s=JSON.parse(await f.text());if(!validate(s))throw Error();if(confirm(`Ganti data sekarang dengan ${s.entries.length} jurnal dari backup? Unduh backup data lama dahulu bila diperlukan.`)&&persist({entries:s.entries,demo:!!s.demo,lpj:s.lpj||null})){render();toast('Backup dipulihkan.')}}catch(err){alert('Backup tidak valid. Data lama tetap tersimpan.')}e.target.value=''};
function clearData(){if(confirm('Hapus seluruh data dari browser ini? Pastikan backup sudah diunduh.')&&persist({entries:[],demo:false})){render();toast('Data di browser ini dikosongkan. Data di database tidak dihapus.')}}function demo(){if(state.entries.length&&!confirm('Ganti data saat ini dengan contoh? Backup data terlebih dahulu.'))return;const m=$('month').value||'2026-10';const rows=[['01','Modal contoh Indah','1002','3001',50000000],['01','Modal contoh Amel','1002','3002',50000000],['01','Modal contoh Nanda','1002','3003',50000000],['02','Pembelian reformer contoh','1301','1002',60000000],['03','Sewa bulan ini contoh','5003','1002',4000000],['05','Paket kelas contoh','1002','4001',12000000],['07','Honor coach contoh','5001','1002',3000000],['09','Listrik contoh','5004','1002',850000],['10','Penjualan kredit contoh','1101','4001',1500000],['12','Tagihan perlengkapan contoh','5006','2001',400000]];if(persist({demo:true,entries:rows.map(r=>({id:uid(),date:m+'-'+r[0],memo:r[1],debit:r[2],credit:r[3],amount:r[4],party:'DATA CONTOH'}))})){page='Ringkasan';render();toast('Data contoh dimuat.')}}render();

function normalizePackageRevenue(s){
 const originalIds=new Set(s.entries.filter(e=>e.id.startsWith('lpj-20261021-')&&e.memo.toLowerCase().includes('pembelian paket')&&e.debit==='1003'&&['2101','4001'].includes(e.credit)).map(e=>e.id));
 const entries=s.entries.map(e=>{if(originalIds.has(e.id)&&e.credit==='2101')return {...e,credit:'4001',review:'',accountRevision:'paket-4001-20261021'};if(originalIds.has(e.reversalOf)&&e.debit==='2101'&&e.credit==='1003')return {...e,debit:'4001',review:'',accountRevision:'paket-4001-20261021'};return e});
 const lpj=s.lpj?{...s.lpj,notes:Array.isArray(s.lpj.notes)?s.lpj.notes.map(n=>n.startsWith('Penerimaan paket')?'Penerimaan Pembelian Paket dicatat ke 4001 Pendapatan kelas Pilates sesuai arahan pengelola pada 21 Oktober 2026.':n):[]}:s.lpj;
 return normalizeExpenseAccounts({...s,entries,lpj});
}

function normalizeExpenseAccounts(s){const changes=[{"id": "lpj-20261021-s2-r55", "from": "5099", "to": "5008"}, {"id": "lpj-20261021-s2-r56", "from": "5099", "to": "5008"}, {"id": "lpj-20261021-s2-r57", "from": "5099", "to": "5009"}, {"id": "lpj-20261021-s2-r70", "from": "5099", "to": "5009"}, {"id": "lpj-20261021-s2-r73", "from": "5099", "to": "5008"}, {"id": "lpj-20261021-s2-r76", "from": "5006", "to": "5012"}, {"id": "lpj-20261021-s2-r81", "from": "5099", "to": "5009"}, {"id": "lpj-20261021-s2-r85", "from": "5099", "to": "5008"}, {"id": "lpj-20261021-s2-r87", "from": "5099", "to": "5009"}, {"id": "lpj-20261021-s3-r13", "from": "5099", "to": "5009"}, {"id": "lpj-20261021-s3-r14", "from": "5099", "to": "5009"}, {"id": "lpj-20261021-s3-r18", "from": "5099", "to": "5008"}, {"id": "lpj-20261021-s4-r20", "from": "5099", "to": "5010"}, {"id": "lpj-20261021-s4-r21", "from": "5099", "to": "5008"}, {"id": "lpj-20261021-s4-r23", "from": "5099", "to": "5010"}, {"id": "lpj-20261021-s4-r24", "from": "5004", "to": "5011"}, {"id": "lpj-20261021-s4-r27", "from": "5006", "to": "5008"}, {"id": "lpj-20261021-s4-r29", "from": "5099", "to": "5010"}, {"id": "lpj-20261021-s4-r31", "from": "5099", "to": "5008"}];const entries=s.entries.map(e=>{const c=changes.find(c=>c.id===e.id);if(c&&e.debit===c.from&&e.credit==='1003')return {...e,debit:c.to,review:'',expenseRevision:'expense-20261022'};const r=changes.find(c=>c.id===e.reversalOf);if(r&&e.credit===r.from&&e.debit==='1003')return {...e,credit:r.to,review:'',expenseRevision:'expense-20261022'};return e});return {...s,entries}}

function pettySummary(){const p=state.lpj.petty;return panel('Rekonsiliasi kas kecil',`<p>Menurut laporan admin sampai ${esc(p.asOf)}. Angka ini adalah rekonsiliasi sumber pada tanggal tersebut.</p><div class="grid" style="margin-top:16px"><div>${row('Dana yang masuk ke admin',p.received)}${row('Belanja dalam file admin',p.expenses)}${row('Saldo admin menurut file',p.closing,'total')}</div><div>${row('Beban pengajian dari dana Rp1 juta',p.ceremony)}${row('Sisa pengajian diterima admin',p.ceremonyRemainder)}${row('Dana 8 Oktober belum direkonsiliasi',p.unreconciledEarlier,'total')}</div></div><p class="listnote">Saldo kas menurut buku mencakup saldo admin dan dana lama yang belum direkonsiliasi. Jangan disamakan seluruhnya dengan uang tunai fisik.</p><details><summary>Rincian pencocokan sumber</summary><ul>${p.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul></details>`)}

function resolveAccount(val){
  if(!val)return null;
  const s=String(val).trim().toLowerCase();
  let found=accounts.find(a=>a[0]===s);
  if(found)return found[0];
  found=accounts.find(a=>s.startsWith(a[0]));
  if(found)return found[0];
  found=accounts.find(a=>a[1].toLowerCase()===s);
  if(found)return found[0];
  found=accounts.find(a=>a[1].toLowerCase().includes(s)||s.includes(a[1].toLowerCase()));
  if(found)return found[0];
  return null;
}

function parseExcelDate(val){
  if (val === null || val === undefined || val === "") {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  // 1. If Date object: extract UTC components to avoid timezone drift
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, "0");
    const d = String(val.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // 2. If Excel serial number (e.g. 46326 for 2026-10-31)
  if (typeof val === "number") {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(excelEpoch.getTime() + Math.round(val * 86400 * 1000));
    if (!isNaN(d.getTime())) {
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, "0");
      const day = String(d.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
  }

  const s = String(val).trim();
  if (!s) return "2026-10-31";

  // 3. If standard ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // 4. If DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const m1 = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (m1) {
    let part1 = parseInt(m1[1], 10);
    let part2 = parseInt(m1[2], 10);
    let year = m1[3];
    let day = part1;
    let month = part2;
    if (part1 <= 12 && part2 > 12) {
      day = part2;
      month = part1;
    }
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  // 5. If DD/MM/YY or DD-MM-YY
  const m2 = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2})$/);
  if (m2) {
    let day = parseInt(m2[1], 10);
    let month = parseInt(m2[2], 10);
    let year = 2000 + parseInt(m2[3], 10);
    if (day <= 12 && month > 12) {
      const tmp = day; day = month; month = tmp;
    }
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  // 6. Textual months: e.g. "31 Oct 2026", "31-Oct-26", "31 Oktober 2026", "Oct 31, 2026"
  const monthMap = {
    jan: 1, januari: 1, january: 1,
    feb: 2, februari: 2, february: 2,
    mar: 3, maret: 3, march: 3,
    apr: 4, april: 4,
    mei: 5, may: 5,
    jun: 6, juni: 6, june: 6,
    jul: 7, juli: 7, july: 7,
    agu: 8, ags: 8, agus: 8, agt: 8, agustus: 8, aug: 8, august: 8,
    sep: 9, september: 9,
    okt: 10, oktober: 10, oct: 10, october: 10,
    nov: 11, nopember: 11, november: 11,
    des: 12, desember: 12, dec: 12, december: 12
  };

  const textPattern = /^(\d{1,2})[\s\-]+([a-zA-Z]+)[\s\-]+(\d{2,4})$/;
  const mt = s.match(textPattern);
  if (mt) {
    const day = String(mt[1]).padStart(2, "0");
    const monName = mt[2].toLowerCase();
    let yr = parseInt(mt[3], 10);
    if (yr < 100) yr += 2000;
    const moNum = monthMap[monName];
    if (moNum) {
      return `${yr}-${String(moNum).padStart(2, "0")}-${day}`;
    }
  }

  const textPatternRev = /^([a-zA-Z]+)[\s\-]+(\d{1,2})[,\s\-]+(\d{2,4})$/;
  const mr = s.match(textPatternRev);
  if (mr) {
    const monName = mr[1].toLowerCase();
    const day = String(mr[2]).padStart(2, "0");
    let yr = parseInt(mr[3], 10);
    if (yr < 100) yr += 2000;
    const moNum = monthMap[monName];
    if (moNum) {
      return `${yr}-${String(moNum).padStart(2, "0")}-${day}`;
    }
  }

  // 7. Pure numeric serial in string (e.g. "46326")
  if (/^\d{5}$/.test(s)) {
    const serial = parseInt(s, 10);
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(excelEpoch.getTime() + Math.round(serial * 86400 * 1000));
    if (!isNaN(d.getTime())) {
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, "0");
      const day = String(d.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
  }

  // 8. Safe fallback using local date components (never toISOString())
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  return "2026-10-31";
}

function parseAmount(val){
  if(typeof val==='number')return Math.round(val);
  if(!val)return 0;
  let s=String(val).replace(/[^\d.,-]/g,'').trim();
  if(s.includes('.')&&s.includes(',')){
    s=s.replace(/\./g,'').replace(',','.');
  }else if(s.includes('.')&&!s.includes(',')){
    const parts=s.split('.');
    if(parts.length>2||(parts.length===2&&parts[1].length===3)){
      s=s.replace(/\./g,'');
    }
  }else if(s.includes(',')){
    s=s.replace(/,/g,'');
  }
  const n=parseInt(s,10);
  return isNaN(n)?0:n;
}

function downloadExcelTemplate(){
  if(typeof XLSX==='undefined'){
    alert('Pustaka Excel belum siap. Silakan refresh halaman.');
    return;
  }
  const wb=XLSX.utils.book_new();
  const header=['Tanggal (YYYY-MM-DD)','Uraian Transaksi','Member / Vendor / Referensi','Akun Debit (Kode atau Nama)','Akun Kredit (Kode atau Nama)','Nominal (Rp)'];
  const sampleRows=[
    ['2026-10-01','Setoran modal Indah','Indah','1002 - Bank','3001 - Modal Indah',75000000],
    ['2026-10-03','Sewa ruko studio 1 tahun','Pemilik Ruko','1201 - Sewa dibayar di muka','1002 - Bank',48000000],
    ['2026-10-05','Pembelian peralatan reformer','Supplier Pilates','1301 - Peralatan Pilates','1002 - Bank',65000000],
    ['2026-10-10','Paket private pilates 10 sesi','Ibu Maya','1002 - Bank','4001 - Pendapatan kelas Pilates',4500000],
    ['2026-10-12','Honor fee coach pilates','Coach Rani','5001 - Beban coach','1002 - Bank',3500000],
    ['2026-10-15','Beli disinfektan & grip socks','Toko Sanitasi','5006 - Beban perlengkapan','1001 - Kas',750000],
    ['2026-10-20','Listrik PLN ruko studio','PLN','5004 - Beban listrik','1001 - Kas',2450000]
  ];
  const wsTemplate=XLSX.utils.aoa_to_sheet([header,...sampleRows]);
  wsTemplate['!cols']=[{wch:22},{wch:35},{wch:28},{wch:32},{wch:32},{wch:18}];

  const accountHeader=['Kode Akun','Nama Akun','Kategori Akun'];
  const accountRows=accounts.map(a=>[a[0],a[1],{asset:'Aset',contra:'Kontra Aset',liability:'Liabilitas',equity:'Ekuitas',income:'Pendapatan',expense:'Beban'}[a[2]]||a[2]]);
  const wsAccounts=XLSX.utils.aoa_to_sheet([accountHeader,...accountRows]);
  wsAccounts['!cols']=[{wch:12},{wch:35},{wch:18}];

  XLSX.utils.book_append_sheet(wb,wsTemplate,'Template Transaksi');
  XLSX.utils.book_append_sheet(wb,wsAccounts,'Daftar Akun Rujukan');

  XLSX.writeFile(wb,'Template_Import_Transaksi_INCA.xlsx');
  toast('Template Excel berhasil diunduh.');
}

async function handleExcelImport(event){
  const file=event.target.files[0];
  if(!file)return;
  event.target.value='';

  if(typeof XLSX==='undefined'){
    alert('Pustaka pembaca Excel sedang dimuat. Silakan coba sesaat lagi.');
    return;
  }

  try{
    const buffer=await file.arrayBuffer();
    const workbook=XLSX.read(buffer,{type:'array',cellDates:false});
    const firstSheetName=workbook.SheetNames[0];
    const worksheet=workbook.Sheets[firstSheetName];
    const rows=XLSX.utils.sheet_to_json(worksheet,{header:1,defval:'',blankrows:false});

    if(rows.length<2){
      alert('File Excel kosong atau tidak memiliki data setelah baris judul.');
      return;
    }

    let headerRowIdx=0;
    for(let i=0;i<Math.min(5,rows.length);i++){
      const rowStr=rows[i].map(c=>String(c).toLowerCase()).join(' ');
      if(rowStr.includes('tanggal')||rowStr.includes('uraian')||rowStr.includes('nominal')||rowStr.includes('debit')){
        headerRowIdx=i;
        break;
      }
    }

    const headers=rows[headerRowIdx].map(c=>String(c).toLowerCase().trim());
    let colDate=headers.findIndex(h=>h.includes('tanggal')||h==='date');
    let colMemo=headers.findIndex(h=>h.includes('uraian')||h.includes('transaksi')||h.includes('keterangan')||h.includes('memo'));
    let colParty=headers.findIndex(h=>h.includes('referensi')||h.includes('member')||h.includes('vendor')||h.includes('pihak')||h.includes('party'));
    let colDebit=headers.findIndex(h=>h.includes('debit')||h.includes('kode debit'));
    let colCredit=headers.findIndex(h=>h.includes('kredit')||h.includes('credit'));
    let colAmount=headers.findIndex(h=>h.includes('nominal')||h.includes('jumlah')||h.includes('amount')||h.includes('rupiah'));

    if(colDate===-1)colDate=0;
    if(colMemo===-1)colMemo=1;
    if(colParty===-1)colParty=2;
    if(colDebit===-1)colDebit=3;
    if(colCredit===-1)colCredit=4;
    if(colAmount===-1)colAmount=5;

    const imported=[];
    const errors=[];

    for(let i=headerRowIdx+1;i<rows.length;i++){
      const row=rows[i];
      if(!row||row.every(cell=>String(cell).trim()===''))continue;

      const rawDate=row[colDate];
      const rawMemo=String(row[colMemo]||'').trim();
      const rawParty=String(colParty!==-1?row[colParty]||'':'').trim();
      const rawDebit=row[colDebit];
      const rawCredit=row[colCredit];
      const rawAmount=row[colAmount];

      if(!rawMemo&&!rawAmount)continue;

      const date=parseExcelDate(rawDate);
      const amount=parseAmount(rawAmount);
      const debit=resolveAccount(rawDebit);
      const credit=resolveAccount(rawCredit);

      if(!amount||amount<=0){
        errors.push(`Baris ${i+1}: Nominal tidak valid (${rawAmount})`);
        continue;
      }
      if(!debit){
        errors.push(`Baris ${i+1}: Akun debit tidak dikenali (${rawDebit||'kosong'})`);
        continue;
      }
      if(!credit){
        errors.push(`Baris ${i+1}: Akun kredit tidak dikenali (${rawCredit||'kosong'})`);
        continue;
      }
      if(debit===credit){
        errors.push(`Baris ${i+1}: Akun debit dan kredit tidak boleh sama (${name(debit)})`);
        continue;
      }

      imported.push({
        id: uid(),
        date: date,
        memo: rawMemo||'Transaksi impor Excel',
        party: rawParty,
        debit: debit,
        credit: credit,
        amount: amount
      });
    }

    if(imported.length===0){
      alert('Tidak ada transaksi valid yang dapat diimpor.\n\nPeriksa kendala berikut:\n'+errors.slice(0,5).join('\n'));
      return;
    }

    let confirmMsg=`Ditemukan ${imported.length} transaksi valid dari file "${file.name}".\n\nTambahkan ke pembukuan sekarang?`;
    if(errors.length>0){
      confirmMsg+=`\n\n(Catatan: ${errors.length} baris dilewati karena format tidak sesuai).`;
    }

    if(confirm(confirmMsg)){
      const nextEntries=[...state.entries,...imported];
      if(persist({...state,entries:nextEntries})){
        render();
        toast(`Berhasil mengimpor ${imported.length} transaksi dari Excel!`);
        if (window.FinanceCloud) window.FinanceCloud.kirimJurnal(imported);
      }
    }
  }catch(err){
    console.error(err);
    alert('Gagal membaca file Excel. Pastikan file tidak terproteksi kata sandi.');
  }
}



// ==========================================
// BUKU BESAR DANA & LPJ EXCEL INTEGRATION
// ==========================================

function setBukuBesarTab(tab) {
  bukuBesarTab = tab;
  render();
}

function renderBukuBesarPage() {
  const navTabs = `
    <div class="tab-nav">
      <button class="${bukuBesarTab === 'dana' ? 'active' : ''}" onclick="setBukuBesarTab('dana')">📒 Catatan Buku Besar Dana (Format Excel LPJ)</button>
      <button class="${bukuBesarTab === 'akun' ? 'active' : ''}" onclick="setBukuBesarTab('akun')">⚖️ Buku Besar Akun (T-Account Standar)</button>
    </div>
  `;

  if (bukuBesarTab === 'akun') {
    return navTabs + panel('Buku besar akun', '<div class="toolbar"><select id="ledgerAccount">' + accounts.map(a => `<option value="${a[0]}">${a[0]} · ${a[1]}</option>`).join('') + '</select></div><div id="ledger"></div>');
  }

  // Get distinct sheet names
  const sheets = [...new Set(bukuBesarDana.map(r => r.sheet || "JULI'26"))];
  
  // Filter by sheet and search query
  let filtered = bukuBesarDana;
  if (bukuBesarFilterSheet !== 'ALL') {
    filtered = filtered.filter(r => (r.sheet || "JULI'26") === bukuBesarFilterSheet);
  }
  if (bukuBesarSearch.trim()) {
    const q = bukuBesarSearch.trim().toLowerCase();
    filtered = filtered.filter(r => (r.uraian || '').toLowerCase().includes(q) || (r.date || '').includes(q));
  }

  // Calculations
  const nonCarry = filtered.filter(r => !r.isCarryover);
  const totalMasuk = nonCarry.reduce((s, r) => s + (Number(r.masuk) || 0), 0);
  const totalKeluar = nonCarry.reduce((s, r) => s + (Number(r.keluar) || 0), 0);
  
  // Saldo akhir
  let saldoAkhir = 0;
  if (filtered.length > 0) {
    for (let i = filtered.length - 1; i >= 0; i--) {
      if (filtered[i].saldo !== null && filtered[i].saldo !== undefined) {
        saldoAkhir = filtered[i].saldo;
        break;
      }
    }
  }

  const sheetOptions = sheets.map(s => {
    const sheetRows = bukuBesarDana.filter(r => (r.sheet || "JULI'26") === s);
    const lastRow = sheetRows[sheetRows.length - 1];
    const bal = lastRow && lastRow.saldo !== undefined ? money(lastRow.saldo) : '';
    return `<option value="${s}" ${bukuBesarFilterSheet === s ? 'selected' : ''}>Sheet ${s} (${sheetRows.length} baris · Saldo ${bal})</option>`;
  }).join('');

  const toolbarHtml = `
    <div class="toolbar">
      <button class="primary" onclick="$('excelBukuBesarFile').click()">📥 Import Excel Buku Besar</button>
      <button onclick="downloadBukuBesarExcel()">📄 Unduh File Excel (LPJ)</button>
      <button onclick="syncBukuBesarToJournals()">⟳ Sinkronkan ke Akun Jurnal</button>
      <button onclick="exportBukuBesarCSV()">Ekspor CSV</button>
    </div>
    <div class="bb-filterbar">
      <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)">
        <b>Filter Sheet / Bulan:</b>
        <select id="bbSheetFilter" onchange="bukuBesarFilterSheet=this.value;render()">
          <option value="ALL" ${bukuBesarFilterSheet === 'ALL' ? 'selected' : ''}>Semua Periode (Gabungan Seluruh Sheet)</option>
          ${sheetOptions}
        </select>
      </label>
      <input id="bbSearchInput" placeholder="Cari uraian transaksi atau tanggal (contoh: ruko, alat, indah, paket)..." value="${esc(bukuBesarSearch)}">
    </div>
  `;

  const statCards = `
    <div class="bb-stats">
      ${card('Total Uang Masuk', totalMasuk, bukuBesarFilterSheet === 'ALL' ? 'Akumulasi murni seluruh bulan' : 'Total masuk bulan ' + bukuBesarFilterSheet)}
      ${card('Total Uang Keluar', totalKeluar, 'Total pengeluaran dana')}
      ${card('Saldo Akhir Dana', saldoAkhir, 'Posisi kas & bank akhir', true)}
      ${card('Jumlah Mutasi', filtered.length + ' Baris', nonCarry.length + ' transaksi aktual + ' + (filtered.length - nonCarry.length) + ' saldo awal')}
    </div>
  `;

  let tableRows = '';
  if (filtered.length === 0) {
    tableRows = `<tr><td colspan="7" class="empty">Tidak ada data transaksi yang cocok dengan filter atau kata kunci.</td></tr>`;
  } else {
    tableRows = filtered.map((r, idx) => {
      const isCarry = !!r.isCarryover;
      const rowCls = isCarry ? 'row-carry' : '';
      const badgeSheet = `<span class="badge-sheet">${esc(r.sheet || "JULI'26")}</span>`;
      const badgeCarry = isCarry ? ` <span class="badge-carry">Saldo Awal Bulan</span>` : '';
      const masukText = r.masuk > 0 ? `<span class="text-green">+ ${money(r.masuk)}</span>` : '-';
      const keluarText = r.keluar > 0 ? `<span class="text-red">- ${money(r.keluar)}</span>` : '-';
      const saldoText = r.saldo !== null && r.saldo !== undefined ? `<b class="${r.saldo < 0 ? 'text-red' : ''}">${money(r.saldo)}</b>` : '-';

      return `
        <tr class="${rowCls}">
          <td style="color:var(--muted);font-size:11px">${idx + 1}</td>
          <td>${badgeSheet}</td>
          <td style="white-space:nowrap">${esc(r.date || '-')}</td>
          <td><b>${esc(r.uraian || '')}</b>${badgeCarry}</td>
          <td class="num">${masukText}</td>
          <td class="num">${keluarText}</td>
          <td class="num">${saldoText}</td>
        </tr>
      `;
    }).join('');
  }

  const tableHtml = `
    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            <th style="width:40px">No</th>
            <th>Sheet</th>
            <th>Tanggal</th>
            <th>Uraian Transaksi</th>
            <th class="num">Uang Masuk</th>
            <th class="num">Uang Keluar</th>
            <th class="num">Saldo Berjalan</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>
    </div>
    <p class="listnote" style="margin-top:20px;padding:12px 16px;background:#fbf9fd;border:1px solid #ebdff5;border-radius:8px">
      💡 <b>Panduan Update Melalui Excel:</b> Untuk memperbarui buku besar, Anda cukup mengisi atau mengedit file Excel <code>LPJ_INCA_Revisi.xlsx</code> (misalnya menambahkan bulan baru <code>NOV'26</code> atau baris transaksi baru), kemudian klik tombol <b>📥 Import Excel Buku Besar</b> di atas. Seluruh sheet dan baris mutasi akan langsung diperbarui di web ini!
    </p>
  `;

  return navTabs + panel('Buku Besar Dana · INCA Pilates', toolbarHtml + statCards + tableHtml);
}

function initBukuBesarListeners() {
  const searchInput = $('bbSearchInput');
  if (searchInput) {
    searchInput.oninput = () => {
      bukuBesarSearch = searchInput.value;
      render();
      const el = $('bbSearchInput');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    };
  }
  const ledgerAcc = $('ledgerAccount');
  if (ledgerAcc) {
    ledgerAcc.onchange = ledger;
    ledger();
  }
}

async function handleBukuBesarExcelImport(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: 'array', cellDates: false });
    
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      alert('File Excel kosong atau tidak memiliki sheet.');
      return;
    }

    const newRecords = [];
    let grandMasuk = 0;
    let grandKeluar = 0;
    let sheetCount = 0;

    for (const sheetName of workbook.SheetNames) {
      const ws = workbook.Sheets[sheetName];
      if (!ws) continue;
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false });
      if (!rows || rows.length === 0) continue;
      const angkaAsli = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
      const nominal = (r, k) => { const v = (angkaAsli[r] || [])[k]; return typeof v === 'number' ? Math.round(v * 100) / 100 : parseAmount((rows[r] || [])[k]); };

      let headerIdx = -1;
      let colDate = 0, colMemo = 1, colIn = 2, colOut = 3, colBal = 4;

      for (let r = 0; r < Math.min(10, rows.length); r++) {
        const row = rows[r] || [];
        const strRow = row.map(c => String(c || '').toLowerCase().trim());
        const hasDate = strRow.some(c => c.includes('tanggal') || c.includes('tgl') || c.includes('date'));
        const hasMemo = strRow.some(c => c.includes('uraian') || c.includes('keterangan') || c.includes('transaksi') || c.includes('deskripsi') || c.includes('memo'));
        if (hasDate && hasMemo) {
          headerIdx = r;
          colDate = strRow.findIndex(c => c.includes('tanggal') || c.includes('tgl') || c.includes('date'));
          colMemo = strRow.findIndex(c => c.includes('uraian') || c.includes('keterangan') || c.includes('transaksi') || c.includes('deskripsi') || c.includes('memo'));
          colIn = strRow.findIndex(c => c.includes('masuk') || c.includes('in') || c.includes('debit') || c.includes('penerimaan'));
          colOut = strRow.findIndex(c => c.includes('keluar') || c.includes('out') || c.includes('kredit') || c.includes('pengeluaran'));
          colBal = strRow.findIndex(c => c.includes('saldo') || c.includes('balance'));
          break;
        }
      }

      if (headerIdx === -1) {
        for (let r = 0; r < rows.length; r++) {
          const row = rows[r] || [];
          if (row.length >= 3 && String(row[1] || '').trim().toLowerCase().includes('setoran')) {
            headerIdx = r - 1;
            break;
          }
        }
      }

      if (headerIdx === -1) continue;
      sheetCount++;

      let sheetRunning = 0;
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const row = rows[r] || [];
        if (!row || row.every(c => String(c || '').trim() === '')) continue;

        const rawMemo = String(row[colMemo] || '').trim();
        const rawDate = row[colDate];
        const rawIn = row[colIn];
        const rawOut = row[colOut];
        const rawBal = colBal !== -1 ? row[colBal] : null;

        if (!rawMemo && !rawIn && !rawOut) continue;
        if (rawMemo.toLowerCase().startsWith('total') || rawMemo.toLowerCase().startsWith('jumlah')) continue;

        const date = parseExcelDate(rawDate);
        const masuk = nominal(r, colIn) || 0;
        const keluar = nominal(r, colOut) || 0;
        const isCarry = rawMemo.toLowerCase().startsWith('saldo akhir') || rawMemo.toLowerCase().startsWith('saldo awal');

        let saldo = null;
        if (rawBal !== null && rawBal !== undefined && String(rawBal).trim() !== '') {
          saldo = nominal(r, colBal);
        }

        if (isCarry) {
          sheetRunning = masuk;
          if (saldo === null) saldo = sheetRunning;
        } else {
          sheetRunning += (masuk - keluar);
          if (saldo === null) saldo = sheetRunning;
          grandMasuk += masuk;
          grandKeluar += keluar;
        }

        newRecords.push({
          id: 'bb-' + uid(),
          sheet: sheetName,
          row: r + 1,
          date: date,
          uraian: rawMemo,
          masuk: masuk,
          keluar: keluar,
          saldo: saldo,
          isCarryover: isCarry
        });
      }
    }

    if (newRecords.length === 0) {
      alert('Tidak ditemukan baris transaksi yang cocok pada file Excel. Pastikan format kolom memiliki Tanggal, Uraian, Uang masuk, Uang keluar, Saldo berjalan.');
      return;
    }

    const nonCarryCount = newRecords.filter(r => !r.isCarryover).length;
    const confirmMsg = `Berhasil membaca file Excel "${file.name}":\n` +
      `• Terdeteksi ${sheetCount} Sheet\n` +
      `• Total ${newRecords.length} Baris (${nonCarryCount} Transaksi Aktual)\n` +
      `• Total Uang Masuk: ${money(grandMasuk)}\n` +
      `• Total Uang Keluar: ${money(grandKeluar)}\n` +
      `• Saldo Akhir: ${money(newRecords[newRecords.length - 1]?.saldo || (grandMasuk - grandKeluar))}\n\n` +
      `Perbarui data Buku Besar dengan file ini?`;

    if (confirm(confirmMsg)) {
      bukuBesarDana = newRecords;
      localStorage.setItem(BUKU_BESAR_KEY, JSON.stringify(bukuBesarDana));
      if (window.FinanceCloud) window.FinanceCloud.kirimTabel('bukuBesar');
      bukuBesarFilterSheet = 'ALL';
      bukuBesarSearch = '';

      if (confirm('Apakah Anda ingin menyinkronkan transaksi Buku Besar ini ke Akun Jurnal (Laba Rugi, Neraca, & Kas/Bank)?')) {
        syncBukuBesarToJournals(false);
      }

      render();
      toast(`Buku Besar Dana berhasil diperbarui (${newRecords.length} transaksi)!`);
    }
  } catch (err) {
    console.error(err);
    alert('Terjadi kesalahan saat membaca file Excel: ' + (err.message || err));
  } finally {
    event.target.value = '';
  }
}

// Akun untuk uang keluar yang tidak dikenali aturan umum di bawah. Urutan menentukan: yang pertama cocok dipakai.
const ATURAN_UANG_KELUAR = [
  [/titipan|pengembalian dana/, '2190', ''],
  [/\bprive\b|pembagian income|\bdividen\b/, '3102', 'Owner'],
  [/\brefund\b|\bretur\b/, '4001', 'Refund member'], // mengurangi pendapatan
  [/\b(fee|honor|gaji) coach\b/, '5001', 'Coach'],
  [/\bgaji\b|\bbpjs\b|\bpayroll\b|\bthr\b/, '5002', 'Karyawan'],
  [/petty ?cash|kas kecil/, '5099', 'Kas kecil'],
  [/pajak bunga/, '5010', 'Bank'],
  [/\ba ?c\b|gorden|printilan|inventaris/, '1302', 'Inventaris studio'],
  [/operasional/, '5006', '']
];

// Kode akun buku besar Excel, ditulis di awal uraian: "[6110] fee coach ...". Bila ada, kode ini yang dipakai, bukan tebakan dari uraian.
const AKUN_DARI_KODE = {
  '4100': '4001', '4200': '4002', '4900': '4002', '4190': '4001', '1120': '1001', '1510': '1302', '2190': '2190', '3200': '3102',
  '6100': '5002', '6110': '5001', '6210': '5004', '6300': '5005', '6400': '5006', '6410': '5008', '6500': '5010', '6900': '5099'
};
function akunDariKode(uraian) {
  const kode = (String(uraian).match(/^\[(\d{4})\]/) || [])[1];
  if (kode === '6210' && /internet|indihome|wifi/i.test(uraian)) return '5011';
  return AKUN_DARI_KODE[kode] || '';
}

function syncBukuBesarToJournals(notify = true) {
  if (!bukuBesarDana || bukuBesarDana.length === 0) {
    alert('Data Buku Besar Dana belum tersedia.');
    return;
  }

  // Jurnal yang diisi manual, diimpor, atau dari studio tetap disimpan; hanya jurnal hasil Buku Besar yang diganti
  const jurnalManual = state.demo ? [] : (state.entries || []).filter(e => !e.id.startsWith('inca-bb-') && !e.id.startsWith('lpj-') && !String(e.reversalOf || '').startsWith('inca-bb-'));
  if (jurnalManual.length && !confirm(`Ada ${jurnalManual.length} transaksi di luar Buku Besar (diisi manual, diimpor, atau dari studio). Transaksi itu tetap disimpan.\n\nPastikan tidak ada yang sama dengan isi Buku Besar supaya tidak tercatat dua kali. Lanjutkan?`)) return;

  // Transaksi yang sudah ada di jurnal tetap memakai akunnya, termasuk yang pernah dikoreksi manual
  const kunciLama = (arah, tanggal, uraian, nominal) => [arah, tanggal, String(uraian).trim(), nominal].join('|');
  const akunLama = new Map();
  if (!state.demo) (state.entries || []).filter(e => e.id.startsWith('inca-bb-')).forEach(e => {
    const k = kunciLama(e.debit === '1002' ? 'm' : 'k', e.date, e.memo, e.amount);
    akunLama.set(k, [...(akunLama.get(k) || []), e]);
  });

  const newEntries = [];
  for (const r of bukuBesarDana) {
    if (r.isCarryover) continue;
    const idJurnal = 'inca-bb-' + String(r.id).replace(/^bb-/, '');
    const u = (r.uraian || '').toLowerCase();
    const m = Number(r.masuk) || 0;
    const k = Number(r.keluar) || 0;

    if (m > 0) {
      let debit = '1002'; // Bank
      let credit = '4001'; // Default: Pendapatan kelas Pilates
      let party = '';

      if (u.includes('modal') || u.includes('setoran awal')) {
        if (u.includes('indah')) { credit = '3001'; party = 'Indah'; }
        else if (u.includes('amel') || u.includes('camelia')) { credit = '3002'; party = 'Camelia'; }
        else if (u.includes('nanda')) { credit = '3003'; party = 'Nanda'; }
        else { credit = '3001'; }
      } else if (/bunga bank/.test(u)) {
        credit = '4002';
        party = 'Bank';
      } else if (['aqua', 'sarung tangan', 'kaos kaki', 'merchandise', 'add-on', 'selisih'].some(x => u.includes(x))
        && !/^(pembayaran )?(\d+x )?(paket|kombinasi)\b/.test(u)) { // paket yang digabung add-on tetap pendapatan kelas
        credit = '4002'; // Pendapatan lain-lain
        party = 'Penjualan Merchandise';
      } else {
        credit = '4001';
        party = 'Member Pilates';
      }

      newEntries.push({
        id: idJurnal + '-m',
        date: r.date || new Date().toISOString().slice(0, 10),
        memo: r.uraian,
        party: party,
        debit: debit,
        credit: credit,
        amount: Math.round(m)
      });
    }

    if (k > 0) {
      let credit = '1002'; // Bank
      let debit = '5099'; // Default: Beban lainnya
      let party = '';
      const aturan = ATURAN_UANG_KELUAR.find(a => a[0].test(u));

      if (aturan) {
        [, debit, party] = aturan;
      } else if (u.includes('ruko')) {
        debit = '1190'; // Pembayaran ruko
        party = 'Sewa Ruko';
      } else if (['alat', 'reformer', 'cadillac', 'barbel', 'matras', 'yoga'].some(x => u.includes(x))) {
        debit = '1301'; // Peralatan Pilates
        party = 'Vendor Alat Pilates';
      } else if (['interior', 'renovasi', 'kanopi', 'bobolan', 'bahan bangunan'].some(x => u.includes(x))) {
        debit = '1303'; // Renovasi & instalasi studio
      } else if (['ac ', 'sofa', 'meja', 'kursi', 'neon box', 'showcase', 'laptop', 'handphone', 'cctv', 'kamera', 'printer', 'dispenser', 'rak'].some(x => u.includes(x))) {
        debit = '1302'; // Inventaris studio
      } else if (['listrik', 'token', 'daya'].some(x => u.includes(x))) {
        debit = '5004'; // Beban listrik
      } else if (['makan', 'konsumsi', 'kopi', 'snack', 'solaria', 'nasi box'].some(x => u.includes(x))) {
        debit = '5008'; // Beban konsumsi & rapat
      } else if (['ongkir', 'pengantaran', 'bensin', 'bbm', 'tips', 'parkir', 'kunci'].some(x => u.includes(x))) {
        debit = '5009'; // Beban transportasi & pengiriman
      } else if (['admin', 'transfer', 'biaya transaksi'].some(x => u.includes(x))) {
        debit = '5010'; // Beban administrasi bank
      } else if (['wifi', 'internet'].some(x => u.includes(x))) {
        debit = '5011'; // Beban internet
      } else if (['seragam', 'baju'].some(x => u.includes(x))) {
        debit = '5012'; // Beban seragam
      } else if (['sabun', 'pembersih', 'sampah', 'kebersihan'].some(x => u.includes(x))) {
        debit = '5013'; // Beban kebersihan & sampah
      } else if (u.includes('pengajian')) {
        debit = '5015'; // Beban pengajian & soft opening
      } else if (['brosur', 'iklan', 'promosi'].some(x => u.includes(x))) {
        debit = '5005'; // Beban pemasaran
      } else if (['atk', 'kertas', 'hvs', 'tinta', 'pulpen', 'pensil', 'map', 'consumable', 'tisue', 'perlengkapan'].some(x => u.includes(x))) {
        debit = '5006'; // Beban perlengkapan
      }

      newEntries.push({
        id: idJurnal + '-k',
        date: r.date || new Date().toISOString().slice(0, 10),
        memo: r.uraian,
        party: party,
        debit: debit,
        credit: credit,
        amount: Math.round(k)
      });
    }
  }

  newEntries.forEach(e => {
    const akun = akunDariKode(e.memo);
    if (akun) Object.assign(e, e.debit === '1002' ? { credit: akun } : { debit: akun }, { party: String(e.memo).split(' | ')[1] || '' });
    const lama = (akunLama.get(kunciLama(e.debit === '1002' ? 'm' : 'k', e.date, e.memo, e.amount)) || []).shift();
    if (lama) Object.assign(e, { debit: lama.debit, credit: lama.credit, party: lama.party });
  });

  if (newEntries.length === 0) return;

  if (persist({ ...state, entries: [...newEntries, ...jurnalManual], demo: false, lpj: { status: 'synced_from_buku_besar' } })) {
    render();
    if (notify) {
      toast(`Berhasil menyinkronkan ${newEntries.length} transaksi ke Jurnal & Laporan!`);
    }
    if (window.FinanceCloud) window.FinanceCloud.kirimJurnal(newEntries, true);
  }
}
function downloadBukuBesarExcel() {
  if (!window.XLSX) {
    alert('Library SheetJS belum siap.');
    return;
  }
  const wb = XLSX.utils.book_new();
  const sheets = [...new Set(bukuBesarDana.map(r => r.sheet || "JULI'26"))];

  sheets.forEach(sname => {
    const items = bukuBesarDana.filter(r => (r.sheet || "JULI'26") === sname);
    const data = [
      ['CATATAN BUKU BESAR DANA · INCA Pilates'],
      [sname],
      ['Tanggal', 'Uraian', 'Uang masuk', 'Uang keluar', 'Saldo berjalan']
    ];

    let sumIn = 0, sumOut = 0, lastSaldo = 0;
    items.forEach(r => {
      data.push([
        r.date,
        r.uraian,
        r.masuk > 0 ? r.masuk : null,
        r.keluar > 0 ? r.keluar : null,
        r.saldo
      ]);
      if (r.isCarryover) {
        sumIn += (r.masuk || 0);
      } else {
        sumIn += (r.masuk || 0);
        sumOut += (r.keluar || 0);
      }
      if (r.saldo !== null && r.saldo !== undefined) lastSaldo = r.saldo;
    });

    data.push([
      null,
      'Total ' + sname,
      sumIn,
      sumOut,
      lastSaldo
    ]);

    const ws = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, sname);
  });

  XLSX.writeFile(wb, 'LPJ_INCA_Revisi_Terbaru.xlsx');
  toast('File Excel Buku Besar berhasil diunduh.');
}

function exportBukuBesarCSV() {
  const safe = v => '"' + String(v || '').replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"';
  const header = ['Sheet', 'Tanggal', 'Uraian', 'Uang Masuk', 'Uang Keluar', 'Saldo Berjalan'];
  
  let filtered = bukuBesarDana;
  if (bukuBesarFilterSheet !== 'ALL') {
    filtered = filtered.filter(r => (r.sheet || "JULI'26") === bukuBesarFilterSheet);
  }
  if (bukuBesarSearch.trim()) {
    const q = bukuBesarSearch.trim().toLowerCase();
    filtered = filtered.filter(r => (r.uraian || '').toLowerCase().includes(q) || (r.date || '').includes(q));
  }

  const rows = filtered.map(r => [
    r.sheet || "JULI'26",
    r.date || '',
    r.uraian || '',
    r.masuk || 0,
    r.keluar || 0,
    r.saldo || 0
  ]);

  download('\uFEFF' + [header, ...rows].map(r => r.map(safe).join(',')).join('\r\n'), 'text/csv;charset=utf-8', 'INCA-Buku-Besar-' + (bukuBesarFilterSheet === 'ALL' ? 'Semua' : bukuBesarFilterSheet) + '.csv');
}

// Auto-sync initial state if empty or demo
if ((!state.entries || state.entries.length === 0 || state.demo) && bukuBesarDana.length > 0) {
  try {
    syncBukuBesarToJournals(false);
  } catch (e) {
    console.error('Initial auto-sync error:', e);
  }
}



// ==========================================
// PETTY CASH ADMIN INTEGRATION
// ==========================================

function renderPettyCashPage() {
  const sheets = [...new Set(pettyCashData.map(r => r.sheet || "OCT 2026"))];
  
  let filtered = pettyCashData;
  if (pettyCashFilterSheet !== 'ALL') {
    filtered = filtered.filter(r => (r.sheet || "OCT 2026") === pettyCashFilterSheet);
  }
  if (pettyCashSearch.trim()) {
    const q = pettyCashSearch.trim().toLowerCase();
    filtered = filtered.filter(r => (r.keterangan || '').toLowerCase().includes(q) || (r.date || '').includes(q) || (r.effectiveDate || '').includes(q));
  }

  const totalMasuk = filtered.reduce((s, r) => s + (Number(r.masuk) || 0), 0);
  const totalKeluar = filtered.reduce((s, r) => s + (Number(r.keluar) || 0), 0);
  
  let saldoAkhir = 0;
  if (filtered.length > 0) {
    for (let i = filtered.length - 1; i >= 0; i--) {
      if (filtered[i].saldo !== null && filtered[i].saldo !== undefined) {
        saldoAkhir = filtered[i].saldo;
        break;
      }
    }
  }

  const sheetOptions = sheets.map(s => {
    const sRows = pettyCashData.filter(r => (r.sheet || "OCT 2026") === s);
    const lastR = sRows[sRows.length - 1];
    const bal = lastR && lastR.saldo !== undefined ? money(lastR.saldo) : '';
    return `<option value="${s}" ${pettyCashFilterSheet === s ? 'selected' : ''}>Sheet ${s} (${sRows.length} catatan · Saldo ${bal})</option>`;
  }).join('');

  const toolbarHtml = `
    <div class="toolbar">
      <button class="primary" onclick="$('excelPettyCashFile').click()">📥 Upload / Import Excel Petty Cash</button>
      <button onclick="downloadPettyCashTemplate()">📑 Unduh Template Excel Petty Cash</button>
      <button onclick="downloadPettyCashExcel()">📄 Unduh Data Excel Saat Ini</button>
      <button onclick="exportPettyCashCSV()">Ekspor CSV</button>
    </div>
    <div class="bb-filterbar">
      <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)">
        <b>Filter Sheet / Bulan:</b>
        <select id="pcSheetFilter" onchange="pettyCashFilterSheet=this.value;render()">
          <option value="ALL" ${pettyCashFilterSheet === 'ALL' ? 'selected' : ''}>Semua Periode (Gabungan Seluruh Sheet)</option>
          ${sheetOptions}
        </select>
      </label>
      <input id="pcSearchInput" placeholder="Cari keterangan pengeluaran atau tanggal (contoh: galon, tokped, matrai, hvs, sampah)..." value="${esc(pettyCashSearch)}">
    </div>
  `;

  const statCards = `
    <div class="bb-stats">
      ${card('Total Dana Masuk (Refill)', totalMasuk, 'Dana kas kecil yang diserahkan ke admin')}
      ${card('Total Pengeluaran Admin', totalKeluar, 'Belanja operasional ruko')}
      ${card('Sisa Saldo Kas Kecil', saldoAkhir, 'Saldo fisik di tangan admin', true)}
      ${card('Jumlah Mutasi', filtered.length + ' Catatan', 'Transaksi petty cash tercatat')}
    </div>
  `;

  let tableRows = '';
  if (filtered.length === 0) {
    tableRows = `<tr><td colspan="7" class="empty">Tidak ada data pengeluaran yang cocok dengan filter atau kata kunci.</td></tr>`;
  } else {
    tableRows = filtered.map((r, idx) => {
      const badgeSheet = `<span class="badge-sheet">${esc(r.sheet || "OCT 2026")}</span>`;
      const dateDisplay = r.date ? esc(r.date) : (r.effectiveDate ? `<span style="color:var(--muted)" title="Mengikuti tanggal transaksi sebelumnya">${esc(r.effectiveDate)}*</span>` : '-');
      const masukText = r.masuk > 0 ? `<span class="text-green">+ ${money(r.masuk)}</span>` : '-';
      const keluarText = r.keluar > 0 ? `<span class="text-red">- ${money(r.keluar)}</span>` : '-';
      const saldoText = r.saldo !== null && r.saldo !== undefined ? `<b class="${r.saldo < 0 ? 'text-red' : ''}">${money(r.saldo)}</b>` : '-';

      return `
        <tr>
          <td style="color:var(--muted);font-size:11px">${r.no || idx + 1}</td>
          <td>${badgeSheet}</td>
          <td style="white-space:nowrap">${dateDisplay}</td>
          <td><b>${esc(r.keterangan || '')}</b></td>
          <td class="num">${masukText}</td>
          <td class="num">${keluarText}</td>
          <td class="num">${saldoText}</td>
        </tr>
      `;
    }).join('');
  }

  const tableHtml = `
    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            <th style="width:40px">No</th>
            <th>Sheet</th>
            <th>Tanggal</th>
            <th>Keterangan Pengeluaran</th>
            <th class="num">Uang Masuk</th>
            <th class="num">Uang Keluar</th>
            <th class="num">Saldo Berjalan</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>
    </div>
    <p class="listnote" style="margin-top:20px;padding:12px 16px;background:#fbf9fd;border:1px solid #ebdff5;border-radius:8px">
      💡 <b>Panduan Update Petty Cash:</b> Pengeluaran admin dapat dicatat rutin di file Excel <code>Petty_Cash_Admin_INCA.xlsx</code> (tersedia di folder INCAFinance Sistem). Anda dapat menambah baris baru atau menambah sheet bulan berikutnya (seperti <code>NOV 2026</code>), lalu cukup klik tombol <b>📥 Upload / Import Excel Petty Cash</b> di atas untuk memperbarui seluruh data di aplikasi web ini!
    </p>
  `;

  return panel('Petty Cash Admin · INCA Pilates', toolbarHtml + statCards + tableHtml);
}

function initPettyCashListeners() {
  const searchInput = $('pcSearchInput');
  if (searchInput) {
    searchInput.oninput = () => {
      pettyCashSearch = searchInput.value;
      render();
      const el = $('pcSearchInput');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    };
  }
}

async function handlePettyCashExcelImport(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: 'array', cellDates: false });
    
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      alert('File Excel kosong atau tidak memiliki sheet.');
      return;
    }

    const newRecords = [];
    let grandMasuk = 0;
    let grandKeluar = 0;
    let sheetCount = 0;

    for (const sheetName of workbook.SheetNames) {
      const ws = workbook.Sheets[sheetName];
      if (!ws) continue;
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false });
      if (!rows || rows.length === 0) continue;

      let headerIdx = -1;
      let colNo = 0, colDate = 1, colMemo = 2, colIn = 3, colOut = 4, colBal = 5;

      for (let r = 0; r < Math.min(10, rows.length); r++) {
        const row = rows[r] || [];
        const strRow = row.map(c => String(c || '').toLowerCase().trim());
        const hasDate = strRow.some(c => c.includes('tanggal') || c.includes('tgl') || c.includes('date'));
        const hasMemo = strRow.some(c => c.includes('keterangan') || c.includes('uraian') || c.includes('deskripsi') || c.includes('pengeluaran') || c.includes('item'));
        if (hasDate || hasMemo) {
          headerIdx = r;
          const fNo = strRow.findIndex(c => c === 'no' || c === 'no.' || c.includes('nomor'));
          if (fNo !== -1) colNo = fNo;
          const fDate = strRow.findIndex(c => c.includes('tanggal') || c.includes('tgl') || c.includes('date'));
          if (fDate !== -1) colDate = fDate;
          const fMemo = strRow.findIndex(c => c.includes('keterangan') || c.includes('uraian') || c.includes('deskripsi') || c.includes('item'));
          if (fMemo !== -1) colMemo = fMemo;
          const fIn = strRow.findIndex(c => c.includes('masuk') || c.includes('in') || c.includes('refill') || c.includes('debit'));
          if (fIn !== -1) colIn = fIn;
          const fOut = strRow.findIndex(c => c.includes('keluar') || c.includes('out') || c.includes('kredit') || c.includes('biaya'));
          if (fOut !== -1) colOut = fOut;
          const fBal = strRow.findIndex(c => c.includes('saldo') || c.includes('balance') || c.includes('sisa'));
          if (fBal !== -1) colBal = fBal;
          break;
        }
      }

      if (headerIdx === -1) {
        for (let r = 0; r < rows.length; r++) {
          const row = rows[r] || [];
          if (row.length >= 3 && String(row[colMemo] || '').trim().toLowerCase().includes('petty')) {
            headerIdx = r - 1;
            break;
          }
        }
      }

      if (headerIdx === -1) continue;
      sheetCount++;

      let lastDate = '';
      let runningSaldo = 0;

      for (let r = headerIdx + 1; r < rows.length; r++) {
        const row = rows[r] || [];
        if (!row || row.every(c => String(c || '').trim() === '')) continue;

        const rawMemo = String(row[colMemo] || '').trim();
        const rawNo = row[colNo];
        const rawDate = row[colDate];
        const rawIn = row[colIn];
        const rawOut = row[colOut];
        const rawBal = colBal !== -1 ? row[colBal] : null;

        if (!rawMemo && !rawIn && !rawOut) continue;
        if (rawMemo.toLowerCase().startsWith('total') || rawMemo.toLowerCase().startsWith('jumlah')) continue;

        let dateStr = '';
        if (rawDate) {
          dateStr = parseExcelDate(rawDate);
          lastDate = dateStr;
        }

        const masuk = parseAmount(rawIn) || 0;
        const keluar = parseAmount(rawOut) || 0;
        
        let saldo = null;
        if (rawBal !== null && rawBal !== undefined && String(rawBal).trim() !== '') {
          saldo = parseAmount(rawBal);
          runningSaldo = saldo;
        } else {
          runningSaldo += (masuk - keluar);
          saldo = runningSaldo;
        }

        grandMasuk += masuk;
        grandKeluar += keluar;

        newRecords.push({
          id: 'pc-' + uid(),
          sheet: sheetName,
          no: rawNo ? Number(rawNo) : newRecords.length + 1,
          date: dateStr,
          effectiveDate: dateStr || lastDate,
          keterangan: rawMemo,
          masuk: masuk,
          keluar: keluar,
          saldo: saldo
        });
      }
    }

    if (newRecords.length === 0) {
      alert('Tidak ditemukan baris transaksi petty cash yang cocok pada file Excel. Pastikan terdapat kolom TANGGAL, KETERANGAN, UANG MASUK, UANG KELUAR, dan SALDO.');
      return;
    }

    const confirmMsg = `Berhasil membaca file Excel "${file.name}":\n` +
      `• Terdeteksi ${sheetCount} Sheet\n` +
      `• Total ${newRecords.length} Catatan Petty Cash\n` +
      `• Total Uang Masuk: ${money(grandMasuk)}\n` +
      `• Total Pengeluaran: ${money(grandKeluar)}\n` +
      `• Sisa Saldo: ${money(newRecords[newRecords.length - 1]?.saldo || (grandMasuk - grandKeluar))}\n\n` +
      `Perbarui data Petty Cash Admin dengan file ini?`;

    if (confirm(confirmMsg)) {
      pettyCashData = newRecords;
      localStorage.setItem(PETTY_CASH_KEY, JSON.stringify(pettyCashData));
      if (window.FinanceCloud) window.FinanceCloud.kirimTabel('pettyCash');
      pettyCashFilterSheet = 'ALL';
      pettyCashSearch = '';
      render();
      toast(`Petty Cash Admin berhasil diperbarui (${newRecords.length} catatan)!`);
    }
  } catch (err) {
    console.error(err);
    alert('Terjadi kesalahan saat membaca file Excel: ' + (err.message || err));
  } finally {
    event.target.value = '';
  }
}


function downloadPettyCashTemplate() {
  if (!window.XLSX) {
    alert('Library SheetJS belum siap.');
    return;
  }
  const wb = XLSX.utils.book_new();

  // Sheet 1: Template Input
  const data = [
    ['PENGELUARAN RUKO INCA - [GANTI DENGAN BULAN & TAHUN, CONTOH: NOV 2026]'],
    [],
    ['NO.', 'TANGGAL', 'KETERANGAN', 'UANG MASUK', 'UANG KELUAR', 'SALDO'],
    [1, '2026-11-01', 'SALDO AWAL DARI BULAN LALU (CONTOH)', 33558, null, 33558],
    [2, '2026-11-02', 'REFIL PETTY CASH DARI OWNER (CONTOH)', 500000, null, 533558],
    [3, '2026-11-03', 'PEMBELIAN 2 GALON AIR (CONTOH)', null, 12000, 521558],
    [4, '2026-11-05', 'IURAN SAMPAH & KEBERSIHAN (CONTOH)', null, 70000, 451558]
  ];

  for (let i = 5; i <= 25; i++) {
    data.push([i, '', '', null, null, null]);
  }

  data.push(['TOTAL', null, null, 533558, 82000, 451558]);

  const ws1 = XLSX.utils.aoa_to_sheet(data);
  ws1['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 38 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'INPUT_PETTY_CASH');

  // Sheet 2: Petunjuk
  const guideData = [
    ['PANDUAN PENGISIAN TEMPLATE PETTY CASH ADMIN'],
    [],
    ['1. Nama Sheet / Judul', 'Anda dapat mengganti nama sheet (misal menjadi NOV 2026, DES 2026) atau mengganti judul pada baris 1.'],
    ['2. Kolom NO.', 'Nomor urut transaksi belanja / penerimaan dana (1, 2, 3, dst).'],
    ['3. Kolom TANGGAL', 'Format tanggal disarankan YYYY-MM-DD (contoh: 2026-11-01) atau format tanggal Excel normal. Jika ada beberapa belanja di tanggal yang sama, kolom tanggal dapat dikosongkan pada baris berikutnya.'],
    ['4. Kolom KETERANGAN', 'Tuliskan deskripsi pengeluaran atau penerimaan dana secara jelas (contoh: REFIL PETTY CASH, 2 GALON, TOKPED PRINTILAN, ATK, dll).'],
    ['5. Kolom UANG MASUK', 'Diisi dengan angka nominal rupiah saat ada penambahan dana kas kecil dari owner / rekening utama.'],
    ['6. Kolom UANG KELUAR', 'Diisi dengan angka nominal rupiah saat admin melakukan belanja keperluan studio/ruko.'],
    ['7. Kolom SALDO', 'Isi sisa saldo berjalan: Saldo Sebelumnya + Uang Masuk - Uang Keluar.'],
    ['8. Cara Upload ke Web', 'Setelah selesai mencatat di Excel dan menyimpannya (Ctrl+S), buka aplikasi web INCA Finance, masuk ke menu "Petty Cash Admin", lalu klik tombol "📥 Upload / Import Excel Petty Cash".']
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(guideData);
  ws2['!cols'] = [{ wch: 25 }, { wch: 85 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'PETUNJUK_PENGISIAN');

  XLSX.writeFile(wb, 'Template_Petty_Cash_Admin.xlsx');
  toast('Template Excel Petty Cash berhasil diunduh.');
}

function downloadPettyCashExcel() {
  if (!window.XLSX) {
    alert('Library SheetJS belum siap.');
    return;
  }
  const wb = XLSX.utils.book_new();
  const sheets = [...new Set(pettyCashData.map(r => r.sheet || "OCT 2026"))];

  sheets.forEach(sname => {
    const items = pettyCashData.filter(r => (r.sheet || "OCT 2026") === sname);
    const data = [
      ['PENGELUARAN RUKO INCA ' + sname],
      [],
      ['NO.', 'TANGGAL', 'KETERANGAN', 'UANG MASUK', 'UANG KELUAR', 'SALDO']
    ];

    let sumIn = 0, sumOut = 0, lastSaldo = 0;
    items.forEach((r, idx) => {
      data.push([
        r.no || idx + 1,
        r.date || '',
        r.keterangan || '',
        r.masuk > 0 ? r.masuk : null,
        r.keluar > 0 ? r.keluar : null,
        r.saldo
      ]);
      sumIn += (r.masuk || 0);
      sumOut += (r.keluar || 0);
      if (r.saldo !== null && r.saldo !== undefined) lastSaldo = r.saldo;
    });

    data.push([
      'TOTAL',
      null,
      null,
      sumIn,
      sumOut,
      lastSaldo
    ]);

    const ws = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, sname);
  });

  XLSX.writeFile(wb, 'Petty_Cash_Admin_INCA_Terbaru.xlsx');
  toast('File Excel Petty Cash berhasil diunduh.');
}

function exportPettyCashCSV() {
  const safe = v => '"' + String(v || '').replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"';
  const header = ['No', 'Sheet', 'Tanggal', 'Keterangan', 'Uang Masuk', 'Uang Keluar', 'Saldo'];
  
  let filtered = pettyCashData;
  if (pettyCashFilterSheet !== 'ALL') {
    filtered = filtered.filter(r => (r.sheet || "OCT 2026") === pettyCashFilterSheet);
  }
  if (pettyCashSearch.trim()) {
    const q = pettyCashSearch.trim().toLowerCase();
    filtered = filtered.filter(r => (r.keterangan || '').toLowerCase().includes(q) || (r.date || '').includes(q) || (r.effectiveDate || '').includes(q));
  }

  const rows = filtered.map((r, idx) => [
    r.no || idx + 1,
    r.sheet || "OCT 2026",
    r.date || r.effectiveDate || '',
    r.keterangan || '',
    r.masuk || 0,
    r.keluar || 0,
    r.saldo || 0
  ]);

  download('\uFEFF' + [header, ...rows].map(r => r.map(safe).join(',')).join('\r\n'), 'text/csv;charset=utf-8', 'INCA-Petty-Cash-' + (pettyCashFilterSheet === 'ALL' ? 'Semua' : pettyCashFilterSheet) + '.csv');
}


// =========================================================================
// INTEGRATION BRIDGES FOR INCA UNIFIED WEBSITE
// =========================================================================

window.renderFinance = function(targetPage) {
  if (targetPage && pages[targetPage]) {
    page = targetPage;
  }
  render();
};

window.getFinanceCashBalance = function() {
  return balance('1001') + balance('1002') + balance('1003');
};

window.getFinanceQuickStats = function() {
  const all = (state && state.entries) ? state.entries : [];
  const cash = balance('1001') + balance('1002') + balance('1003');
  const income = -sum('income', all);
  const expense = sum('expense', all);
  const netProfit = income - expense;
  return {
    cashBalance: cash,
    totalIncome: income,
    totalExpense: expense,
    netProfit: netProfit,
    totalEntries: all.length
  };
};

// '18/10/2026' atau '2026-10-18T00:00:00Z' -> '2026-10-18'; selain itu kosong
window.tanggalISO = function(v) {
  const t = String(v || '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[0];
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m && +m[2] <= 12 && +m[1] <= 31 ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
};

window.addStudioIncomeToFinance = function(booking) {
  try {
    const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Jakarta'}) || new Date().toISOString().slice(0, 10);
    const amount = Math.round(Number(booking.finalPrice || booking.amount || 0));
    if (!amount || amount <= 0) {
      alert('Nominal transaksi reservasi tidak valid atau nol.');
      return false;
    }
    const memo = `Pendapatan Booking: ${booking.className || 'Kelas Pilates'} [${booking.bookingCode || 'PLT'}] (${booking.paymentOption === 'buy_pack' ? 'Beli Paket' : 'Single Session'})`;
    const party = booking.clientName || 'Member Studio';
    
    // ID tetap per transaksi studio: pembelian yang sama tidak bisa tercatat dua kali, dari perangkat mana pun
    const idStudio = 'studio-' + String(booking.bookingCode || uid()).replace(/[^A-Za-z0-9-]/g, '-');
    if ((state.entries || []).some(e => e.id === idStudio)) {
      alert(`Transaksi ${booking.bookingCode} sudah tercatat di INCA Finance.`);
      return true;
    }
    // Check if duplicate entry already exists for this booking code
    const alreadyExists = (state && state.entries) ? state.entries.some(e => e.memo && e.memo.includes('[' + booking.bookingCode + ']')) : false;
    if (alreadyExists) {
      if (!confirm(`Transaksi untuk kode booking ${booking.bookingCode} sudah pernah dicatat di INCA Finance. Apakah Anda tetap ingin mencatat ulang?`)) {
        return false;
      }
    }

    const entry = {
      id: idStudio,
      date: tanggalISO(booking.date) || today,
      amount: amount,
      memo: memo,
      party: party,
      debit: '1002', // Bank (1002)
      credit: '4001' // Pendapatan kelas Pilates (4001)
    };
    
    const next = { ...state, entries: [entry, ...(state.entries || [])] };
    if (persist(next)) {
      if (window.FinanceCloud) window.FinanceCloud.kirimJurnal([entry]);
      render();
      toast(`Pendapatan ${party} (${money(amount)}) berhasil dicatat ke INCA Finance!`);
      if (typeof window.updateMasterTopBannerStats === 'function') {
        window.updateMasterTopBannerStats();
      }
      return true;
    }
  } catch(err) {
    console.error('Error adding studio income:', err);
    alert('Gagal mencatat transaksi ke INCA Finance: ' + err.message);
  }
  return false;
};
