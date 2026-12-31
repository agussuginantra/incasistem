/**

 * ============================================================================

 * INCA PILATES & MINDFUL MOVEMENT

 * Google Sheets Cloud Database Connector & Universal Sync Engine (v2.0)

 * ============================================================================

 * Features:

 * - Real-time cloud sync with Google Sheets (10 Master Tables)

 * - Automatic hooks for Manual Input (Users, Members, Purchases, Check-in, Schedules, etc.)

 * - Automatic hooks for Excel Uploads (Master Studio, Buku Besar, Petty Cash)

 * - Offline fallback (LocalStorage first, background cloud push)

 * - Connection status indicator (🟢 Cloud DB: Aktif / 🟡 Database: Lokal)

 */



(function() {

  function isAuthorizedSuperAdminWithAllMenus() {
    if (typeof window.canAccessCloudDbConfig === 'function') {
      return window.canAccessCloudDbConfig();
    }
    if (typeof window.canOpenCloudDbModal === 'function') {
      return window.canOpenCloudDbModal();
    }
    let u = window.currentAuthUser;
    if (!u) {
      try {
        const raw = sessionStorage.getItem('INCA_AUTH_USER') || localStorage.getItem('INCA_AUTH_USER_REMEMBERED');
        if (raw) u = JSON.parse(raw);
      } catch (e) {}
    }
    if (!u) return false;
    const role = String(u.role || '').toLowerCase();
    const isSuperAdmin = (role === 'owner' || role === 'super admin' || role === 'superadmin');
    if (!isSuperAdmin) return false;
    if (!Array.isArray(u.permissions)) return false;
    const allSysPerms = window.SYSTEM_PERMISSIONS || (typeof SYSTEM_PERMISSIONS !== 'undefined' ? SYSTEM_PERMISSIONS : []);
    if (!allSysPerms || allSysPerms.length === 0) return false;
    return allSysPerms.every(p => u.permissions.includes(p.id));
  }

  const DEFAULT_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxDTJURVmOluphpJjTxZYGPymW5TBHLNFtnJAQByBaVTdEWUUG1HOPwQeCDu_MiiQ0W/exec';

  const OLD_WEB_APP_URLS = [

    'https://script.google.com/macros/s/AKfycbzTyexsJv5vGvWYMcjN9uydLBdUJ5WHEPLmKBLpE7CFZvgOmSXU3tOJPt4953SZuYFV/exec',

    'https://script.google.com/macros/s/AKfycbwaF2-bVnUdG6e3lj9Vm9OcHd0ivTgpKzkeQdJJhtNDq1mEnbAX_rgLdpy1bZM14pBi/exec'

  ];

  const STORAGE_KEY_URL = 'INCA_GOOGLE_SHEETS_URL';

  const STORAGE_KEY_AUTO = 'INCA_GOOGLE_SHEETS_AUTO_SYNC';



  // Otomatis migrasikan URL lama jika tersimpan di LocalStorage browser user ke URL v2.0 terbaru

  try {

    const existingUrl = localStorage.getItem(STORAGE_KEY_URL);

    if (!existingUrl || OLD_WEB_APP_URLS.includes(existingUrl.trim()) || existingUrl.trim() !== DEFAULT_WEB_APP_URL) {

      localStorage.setItem(STORAGE_KEY_URL, DEFAULT_WEB_APP_URL);

    }

  } catch (e) {}



  window.GoogleSheetsSync = {

    getUrl: function() {

      let stored = localStorage.getItem(STORAGE_KEY_URL);

      if (!stored || OLD_WEB_APP_URLS.includes(stored.trim()) || stored.trim() !== DEFAULT_WEB_APP_URL) {

        stored = DEFAULT_WEB_APP_URL;

        try { localStorage.setItem(STORAGE_KEY_URL, DEFAULT_WEB_APP_URL); } catch (e) {}

      }

      return stored || DEFAULT_WEB_APP_URL;

    },

    setUrl: function(url) {

      if (url && url.trim().length > 0) {

        localStorage.setItem(STORAGE_KEY_URL, url.trim());

      } else {

        localStorage.removeItem(STORAGE_KEY_URL);

      }

      this.updateIndicator();

    },

    isAutoSync: function() {

      return localStorage.getItem(STORAGE_KEY_AUTO) !== 'false'; // default true

    },

    setAutoSync: function(val) {

      localStorage.setItem(STORAGE_KEY_AUTO, val ? 'true' : 'false');

    },



    // Semua komunikasi ke server lewat sini. Token dikirim di body, bukan di URL.
    api: async function(action, data, tokenOverride, urlOverride) {
      const token = tokenOverride || (action === 'login' || action === 'ping' ? '' : window.getAuthToken());
      const res = await fetch(urlOverride || this.getUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token, data: data || {}, timestamp: new Date().toISOString() })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      if (json.code === 401 && !tokenOverride && token === window.getAuthToken() && window.handleSessionExpired) {
        window.handleSessionExpired();
      }
      return json;
    },

    testConnection: async function(overrideUrl) {
      try {
        return { success: true, data: await this.api('ping', {}, '', overrideUrl) };
      } catch (err) {
        return { success: false, message: 'Gagal terhubung: ' + err.message };
      }
    },

    // Universal Background Push
    pushRecord: async function(action, recordData) {
      if (!this.getUrl() || !this.isAutoSync() || !window.getAuthToken()) return;
      const idKiriman = recordData && recordData.id;
      nomorKirim++; sedangKirim++;
      try {
        const json = await this.api(action, recordData);
        tandaiTertunda(idKiriman, json.status !== 'success');
        if (json.status !== 'success' && typeof showToast === 'function') {
          showToast('Belum tersimpan ke Google Sheets: ' + esc(json.message || ''), 'warning');
        }
        return json;
      } catch (e) {
        tandaiTertunda(idKiriman, true);
        console.warn(`[Cloud DB Notice: ${action}] Data aman di lokal, sync tertunda:`, e);
      } finally { sedangKirim--; }
    },

    // Convenience Handlers for Specific Entities

    pushMember: function(action, memberData) {

      return this.pushRecord(action || 'saveMember', memberData);

    },

    pushPurchase: function(purchaseData) {

      return this.pushRecord('savePurchase', purchaseData);

    },

    pushAttendance: function(attendanceData) {

      return this.pushRecord('saveAttendance', attendanceData);

    },

    pushSchedule: function(action, scheduleData) {

      return this.pushRecord(action || 'saveSchedule', scheduleData);

    },

    pushClass: function(action, classData) {

      return this.pushRecord(action || 'saveClass', classData);

    },

    pushPackage: function(action, packageData) {

      return this.pushRecord(action || 'savePackage', packageData);

    },

    pushCoach: function(action, coachData) {

      return this.pushRecord(action || 'saveCoach', coachData);

    },

    pushLead: function(action, leadData) {

      return this.pushRecord(action || 'saveLead', leadData);

    },

    // Sinkronisasi hasil unggah Excel
    syncExcel: async function(action, data, label) {
      if (!this.getUrl() || !this.isAutoSync()) return;
      showToast(`Menyinkronkan ${label} ke Google Sheets...`, 'info');
      try {
        const json = await this.api(action, data);
        tandaiTertunda('unggahan-excel', json.status !== 'success');
        if (json.status === 'success') showToast(`✅ ${label} tersimpan ke Google Sheets!`, 'success');
        else showToast(`${label} belum tersimpan ke Google Sheets: ` + esc(json.message || ''), 'warning');
        return json;
      } catch (err) {
        tandaiTertunda('unggahan-excel', true);
        console.warn('Gagal sync Excel ke Google Sheets (tetap aman di browser):', err);
      }
    },

    syncExcelStudioData: function(studioData) {
      return this.syncExcel('syncExcelStudio', {
        members: studioData.members || [],
        packagePurchases: studioData.packagePurchases || [],
        classAttendances: studioData.classAttendances || [],
        schedules: studioData.schedules || []
      }, 'Data Excel studio');
    },

    // Unggah massal semua tabel (khusus Owner). Akun pengguna tidak ikut.
    syncAllToCloud: async function() {
      const s = window.appState || {};
      const journal = (typeof state !== 'undefined' && !state.demo && Array.isArray(state.entries)) ? state.entries : [];
      const json = await this.api('syncAll', {
        members: s.members || [],
        packagePurchases: s.packagePurchases || [],
        classAttendances: s.classAttendances || [],
        schedules: s.schedules || [],
        classes: s.classes || [],
        packages: s.packages || [],
        coaches: s.coaches || [],
        leads: s.leads || [],
        financeEntries: journal.map(e => ({ ...e, debitName: name(e.debit), creditName: name(e.credit) }))
      });
      if (json.status !== 'success') throw new Error(json.message || 'Ditolak server');
      return json;
    },

    // Ambil semua tabel yang boleh dibaca pengguna ini
    pullFromCloud: async function() {
      const json = await this.api('getAll');
      if (json.status !== 'success') throw new Error(json.message || 'Ditolak server');
      return json;
    },

    // Update Header Status Indicator

    

    isAuthorizedSuperAdminWithAllMenus: isAuthorizedSuperAdminWithAllMenus,

    updateIndicator: function() {
      const el = document.getElementById('cloudDbIndicator');
      if (!el) return;
      const url = this.getUrl();
      const isAuthorized = isAuthorizedSuperAdminWithAllMenus();

      if (url) {
        el.className = 'flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/80 border border-emerald-800/80 text-emerald-300 text-[10.5px] font-medium transition whitespace-nowrap ' + (isAuthorized ? 'cursor-pointer hover:bg-emerald-900/80' : 'cursor-pointer opacity-90');
        el.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span><span>Cloud DB: Aktif</span>';
        el.title = isAuthorized 
          ? 'Terhubung ke Google Sheets Database. Klik untuk pengaturan (Akses Super Admin Penuh).' 
          : 'Status: Terhubung ke Google Sheets Database. (Pengaturan dikunci: Hanya untuk Super Admin dengan akses seluruh menu)';
      } else {
        el.className = 'flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-900 border border-gray-800 text-gray-400 text-[10.5px] font-medium transition whitespace-nowrap ' + (isAuthorized ? 'cursor-pointer hover:bg-gray-800' : 'cursor-pointer opacity-90');
        el.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-400"></span><span>Database: Lokal</span>';
        el.title = isAuthorized
          ? 'Berjalan 100% Offline (Lokal). Klik untuk menghubungkan ke Google Sheets.'
          : 'Berjalan 100% Offline (Lokal). (Pengaturan dikunci: Hanya untuk Super Admin dengan akses seluruh menu)';
      }
    }
  };



  // UI Modal Handlers

  window.openCloudDbModal = function() {
    // Validasi Keamanan Mutlak:
    // Hanya Super Admin dengan SELURUH MENU TERBUKA yang dapat membuka menu ini.
    // Jika superadmin tidak dengan semua menu terbuka tidak akan bisa buka.
    // Begitu pula dengan role lainnya (Admin, Finance, Coach, Custom).
    const isAllowed = isAuthorizedSuperAdminWithAllMenus();

    if (!isAllowed) {
      let u = window.currentAuthUser;
      if (!u && typeof getActiveAuthUser === 'function') u = getActiveAuthUser();
      const roleName = u ? (u.roleLabel || u.role || 'Pengguna') : 'Tamu (Belum Login)';
      const isSuperAdmin = u && ['owner', 'super admin', 'superadmin'].includes(String(u.role || '').toLowerCase());

      let errMsg = '';
      if (!u) {
        errMsg = '🚫 Akses Ditolak: Anda harus login sebagai Super Admin dengan akses seluruh menu untuk membuka Integrasi Google Sheets Database.';
      } else if (!isSuperAdmin) {
        errMsg = `🚫 Akses Ditolak: Menu Integrasi Database Cloud hanya dapat dibuka oleh Super Admin dengan seluruh menu terbuka. Role Anda saat ini (${roleName}) tidak memiliki izin akses.`;
      } else {
        errMsg = '🚫 Akses Ditolak: Akun Super Admin Anda saat ini tidak memiliki seluruh 21 menu terbuka (akses penuh). Menu Integrasi Database Cloud terkunci demi keamanan.';
      }

      if (typeof showToast === 'function') {
        showToast(errMsg, 'warning');
      } else {
        alert(errMsg);
      }
      return;
    }

    const modal = document.getElementById('cloudDbModal');
    if (!modal) return;
    const urlInput = document.getElementById('cloudDbUrl');
    const autoSyncCheckbox = document.getElementById('cloudDbAutoSync');
    if (urlInput) urlInput.value = window.GoogleSheetsSync.getUrl();
    if (autoSyncCheckbox) autoSyncCheckbox.checked = window.GoogleSheetsSync.isAutoSync();
    
    const statusMsg = document.getElementById('cloudDbStatusMsg');
    if (statusMsg) statusMsg.innerHTML = '';
    modal.classList.remove('hidden');
  };



  window.closeCloudDbModal = function() {

    const modal = document.getElementById('cloudDbModal');

    if (modal) modal.classList.add('hidden');

  };



  window.handleSaveCloudDbConfig = async function(e) {
    if (e) e.preventDefault();
    if (!isAuthorizedSuperAdminWithAllMenus()) {
      alert('🚫 Akses Ditolak: Hanya Super Admin dengan seluruh menu terbuka yang dapat menyimpan pengaturan database.');
      return;
    }

    const urlInput = document.getElementById('cloudDbUrl');

    const autoSyncCheckbox = document.getElementById('cloudDbAutoSync');

    const statusMsg = document.getElementById('cloudDbStatusMsg');

    const url = urlInput ? urlInput.value.trim() : '';



    if (!url) {

      window.GoogleSheetsSync.setUrl('');

      if (statusMsg) {

        statusMsg.innerHTML = '<div class="p-3 bg-amber-50 text-amber-800 rounded-xl border border-amber-200 text-xs">Pengaturan disimpan: Sistem beroperasi dalam mode <b>Offline (Lokal)</b>.</div>';

      }

      setTimeout(closeCloudDbModal, 1500);

      return;

    }



    if (statusMsg) {

      statusMsg.innerHTML = '<div class="p-3 bg-blue-50 text-blue-700 rounded-xl border border-blue-200 text-xs flex items-center gap-2"><span class="animate-spin inline-block w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full"></span> Menguji koneksi ke Google Sheets API...</div>';

    }



    const test = await window.GoogleSheetsSync.testConnection(url);

    if (test.success) {

      window.GoogleSheetsSync.setUrl(url);

      window.GoogleSheetsSync.setAutoSync(autoSyncCheckbox ? autoSyncCheckbox.checked : true);

      if (statusMsg) {

        statusMsg.innerHTML = `<div class="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 text-xs">

          <strong>✅ Berhasil Terhubung!</strong><br>

          Spreadsheet: <b>INCA Database</b>.

        </div>`;

      }

      if (typeof showToast === 'function') showToast('Google Sheets Database terhubung!', 'success');

      setTimeout(closeCloudDbModal, 1800);

    } else {

      if (statusMsg) {

        statusMsg.innerHTML = `<div class="p-3 bg-red-50 text-red-700 rounded-xl border border-red-200 text-xs">

          <strong>❌ Gagal Terhubung:</strong> ${test.message}

        </div>`;

      }

    }

  };



  window.handleBulkSyncToGoogleSheets = async function() {
    if (!isAuthorizedSuperAdminWithAllMenus()) {
      alert('🚫 Akses Ditolak: Hanya Super Admin dengan seluruh menu terbuka yang dapat mengunggah database ke Google Sheets.');
      return;
    }

    const btn = document.getElementById('btnBulkSyncCloud');

    const statusMsg = document.getElementById('cloudDbStatusMsg');

    if (btn) btn.disabled = true;

    if (statusMsg) {

      statusMsg.innerHTML = '<div class="p-3 bg-purple-50 text-purple-700 rounded-xl border border-purple-200 text-xs flex items-center gap-2"><span class="animate-spin inline-block w-4 h-4 border-2 border-purple-600 border-t-transparent rounded-full"></span> Mengunggah seluruh 10 Tabel Database ke Google Sheets...</div>';

    }



    try {

      const res = await window.GoogleSheetsSync.syncAllToCloud();

      if (statusMsg) {

        statusMsg.innerHTML = '<div class="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 text-xs"><b>✅ Berhasil!</b> Seluruh 10 tabel data lokal telah tersinkronisasi ke Google Sheets.</div>';

      }

      if (typeof showToast === 'function') showToast('Sinkronisasi Google Sheets Berhasil!', 'success');

    } catch (e) {

      if (statusMsg) {

        statusMsg.innerHTML = `<div class="p-3 bg-red-50 text-red-700 rounded-xl border border-red-200 text-xs"><b>Gagal Sinkronisasi:</b> ${esc(e.message)}</div>`;

      }

    } finally {

      if (btn) btn.disabled = false;

    }

  };



  // ==========================================================================
  // TARIK DATA TERBARU OTOMATIS (spreadsheet manual -> database -> website)
  // ==========================================================================
  const JEDA_TARIK = 5 * 60 * 1000;
  const BATAS_DIAM = 30 * 60 * 1000; // tab yang ditinggal tidak memperpanjang sesi login
  const KUNCI_TERTUNDA = 'INCA_KIRIMAN_TERTUNDA';
  let nomorKirim = 0, sedangKirim = 0, sedangTarik = false, tarikTerakhir = 0, aktifTerakhir = Date.now();

  function bacaTertunda() {
    try { return JSON.parse(localStorage.getItem(KUNCI_TERTUNDA) || '[]'); } catch (e) { return []; }
  }
  // Catat kiriman yang gagal, supaya isian itu tidak hilang saat data terbaru ditarik
  function tandaiTertunda(id, gagal) {
    if (!id) return;
    const sisa = bacaTertunda().filter(x => x !== String(id));
    if (gagal) sisa.push(String(id));
    try { localStorage.setItem(KUNCI_TERTUNDA, JSON.stringify(sisa)); } catch (e) {}
  }

  const TABEL_TARIK = ['members', 'packagePurchases', 'classAttendances', 'schedules', 'packages'];
  const potongTanggal = v => window.tanggalISO(v) || v;

  // Pertahankan isian yang hanya ada di browser (alamat, tanggal lahir, tanda "Keuangan OK", kiriman tertunda)
  function gabungkanDataLama(lama) {
    ['members', 'packagePurchases', 'packages'].forEach(t => {
      const peta = new Map((lama[t] || []).map(x => [String(x.id), x]));
      appState[t] = (appState[t] || []).map(x => ({ ...(peta.get(String(x.id)) || {}), ...x }));
    });
    appState.members.forEach(m => { m.joinedDate = potongTanggal(m.joinedDate); });
    appState.packagePurchases.forEach(p => {
      p.date = potongTanggal(p.date); p.startDate = potongTanggal(p.startDate); p.expireDate = potongTanggal(p.expireDate);
    });
    const tertunda = new Set(bacaTertunda());
    if (tertunda.size) {
      TABEL_TARIK.forEach(t => (lama[t] || []).filter(x => tertunda.has(String(x.id))).forEach(x => {
        const i = appState[t].findIndex(y => String(y.id) === String(x.id));
        if (i >= 0) appState[t][i] = x; else appState[t].push(x);
      }));
    }
    // Pembelian yang sudah ada di jurnal tidak menampilkan tombol "+ Keuangan" lagi
    const tercatat = new Set(state.demo ? [] : state.entries.map(e => e.id));
    appState.packagePurchases.forEach(p => { if (tercatat.has('studio-' + p.id)) p.recordedInFinance = true; });
    if (typeof window.ensureSchedulesFromAttendances === 'function') window.ensureSchedulesFromAttendances();
  }

  function terapkanTarif(rows) {
    if (!Array.isArray(rows)) return;
    const valid = rows.filter(r => r['ID Paket'] && String(r['Nama Paket Latihan'] || '').trim());
    if (!valid.length) return;
    const lama = new Map((appState.packages || []).map(p => [String(p.id), p]));
    appState.packages = valid.map(r => ({
      ...(lama.get(String(r['ID Paket'])) || {}),
      id: r['ID Paket'], name: String(r['Nama Paket Latihan']).trim(), category: r['Kategori'] || 'reformer',
      sessions: Number(r['Jumlah Sesi']) || 1, normalPrice: Number(r['Harga Normal (Rp)']) || 0,
      promoPrice: Number(r['Harga Promo (Rp)']) || 0, validityDays: Number(r['Masa Aktif (Hari)']) || 30,
      active: /^(ya|aktif)$/i.test(String(r['Status Aktif']).trim()), firstTimerOnly: /^ya$/i.test(String(r['Khusus First-Timer']).trim()),
      benefits: r['Manfaat'] || '', description: r['Deskripsi'] || ''
    }));
  }

  function sedangMengisi() {
    const el = document.activeElement;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.getClientRects().length) return true;
    return !!document.querySelector('dialog[open], [id$="Modal"].fixed:not(.hidden)');
  }

  window.tarikDataTerbaru = async function(paksa = false) {
    if (sedangTarik || !window.currentAuthUser || !window.getAuthToken || !window.getAuthToken()) return;
    if (!paksa && (document.hidden || sedangMengisi() || Date.now() - tarikTerakhir < JEDA_TARIK || Date.now() - aktifTerakhir > BATAS_DIAM)) return;
    sedangTarik = true;
    tarikTerakhir = Date.now();
    try { await window.handlePullAllFromCloud(true, true, true); } finally { sedangTarik = false; }
    await kirimTertundaFinance();
  };

  ['pointerdown', 'keydown'].forEach(n => document.addEventListener(n, () => { aktifTerakhir = Date.now(); }, { passive: true, capture: true }));
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => window.tarikDataTerbaru(), 3000);
    setInterval(() => window.tarikDataTerbaru(), 60 * 1000); // jeda 5 menit dijaga di tarikDataTerbaru
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) window.tarikDataTerbaru(); });

  // Perangkat baru tidak lagi membawa data bawaan di file website, jadi isi dari server
  // setelah login. Perangkat yang sudah punya data lokal tidak ditimpa.
  window.autoPullIfLocalEmpty = function() {
    const studioEmpty = !(window.appState && Array.isArray(appState.members) && appState.members.length);
    const journalEmpty = !(typeof state !== 'undefined' && Array.isArray(state.entries) && state.entries.length);
    const canFinance = window.currentAuthUser && (window.currentAuthUser.permissions || []).some(p => p.startsWith('finance_'));
    if (studioEmpty || (journalEmpty && canFinance)) return window.handlePullAllFromCloud(true, studioEmpty);
    return window.tarikDataTerbaru(true);
  };

  function applyExtraTables(data) {
    if (Array.isArray(data.DB_Leads) && data.DB_Leads.length) {
      appState.leads = data.DB_Leads.filter(r => String(r['Nama Calon Member'] || '').trim()).map(r => ({
        id: r['ID Lead'], name: r['Nama Calon Member'], phone: String(r['Nomor WhatsApp'] || ''),
        offeredDate: r['Tanggal Ditawarkan'] || '', source: r['Sumber'] || '', status: r['Status'] || 'Prospek'
      }));
    }
    (data.DB_Coach || []).forEach(r => {
      const c = (appState.coaches || []).find(x => x.id === r['ID Coach']);
      if (c) { c.phone = String(r['Nomor Telepon'] || ''); c.email = r['Email'] || ''; }
    });
  }

  // ==========================================================================
  // DATABASE FINANCE: jurnal, Buku Besar Dana, dan Petty Cash
  // Database adalah sumber utama. Isian yang belum terkirim ditandai dan dikirim ulang.
  // ==========================================================================
  const KUNCI_FINANCE = 'INCA_FINANCE_TERTUNDA';
  const uang = v => Number(v) || 0;
  const tanggalSel = v => {
    const t = String(v || '');
    // Sel tanggal dikirim sebagai waktu UTC; kembalikan ke tanggal WIB
    return t.includes('T') ? new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }) : t.slice(0, 10);
  };
  const TABEL_FINANCE = {
    bukuBesar: {
      label: 'Buku Besar Dana', aksi: 'saveBukuBesar', sheet: 'DB_Buku_Besar_Dana', halaman: 'Buku besar',
      baca: () => bukuBesarDana,
      simpan: d => {
        localStorage.setItem(BUKU_BESAR_KEY, JSON.stringify(d));
        localStorage.setItem('inca-buku-besar-dari-database', '1');
        bukuBesarDana = d;
      },
      dariSel: r => ({ id: String(r['ID']), sheet: String(r['Periode']), row: uang(r['Baris']), date: tanggalSel(r['Tanggal']), uraian: String(r['Uraian']),
        masuk: uang(r['Uang Masuk (Rp)']), keluar: uang(r['Uang Keluar (Rp)']), saldo: r['Saldo (Rp)'] === '' ? null : uang(r['Saldo (Rp)']), isCarryover: r['Saldo Pindahan'] === 'Ya' })
    },
    pettyCash: {
      label: 'Petty Cash', aksi: 'savePettyCash', sheet: 'DB_Petty_Cash', halaman: 'Petty Cash Admin',
      baca: () => pettyCashData,
      simpan: d => { localStorage.setItem(PETTY_CASH_KEY, JSON.stringify(d)); pettyCashData = d; },
      dariSel: r => ({ id: String(r['ID']), sheet: String(r['Periode']), no: uang(r['No']), date: tanggalSel(r['Tanggal']), effectiveDate: tanggalSel(r['Tanggal Efektif']),
        keterangan: String(r['Keterangan']), masuk: uang(r['Uang Masuk (Rp)']), keluar: uang(r['Uang Keluar (Rp)']), saldo: r['Saldo (Rp)'] === '' ? null : uang(r['Saldo (Rp)']) })
    }
  };
  // Isi database pada tarikan terakhir; dipakai agar kiriman tertunda tidak menimpa perubahan perangkat lain
  const sidikServer = {};
  let peringatanJurnal = false, sedangKirimUlang = false;

  // kirim: ID jurnal yang dikirim ulang otomatis; cek: jurnal yang hanya ada di browser dan menunggu keputusan;
  // ganti / tabel: penggantian seluruh isi yang gagal terkirim, beserta sidik isi database saat itu
  function bacaFinance() {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(KUNCI_FINANCE)) || {}; } catch (e) {}
    return { kirim: p.kirim || [], cek: p.cek || [], ganti: p.ganti || null, tabel: p.tabel || {} };
  }
  const simpanFinance = p => { try { localStorage.setItem(KUNCI_FINANCE, JSON.stringify(p)); } catch (e) {} };
  const bolehFinance = (...izin) => !!window.currentAuthUser && izin.some(i => window.hasPermission(i));
  const sidikTeks = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return t.length + '-' + h; };
  const isiJurnal = e => ({ id: e.id, date: e.date, memo: e.memo, party: e.party, debit: e.debit, debitName: name(e.debit),
    credit: e.credit, creditName: name(e.credit), amount: e.amount, reversalOf: e.reversalOf || '' });

  // Hasil: 'ok', 'tunda' (jaringan atau sesi; dicoba lagi), 'tolak' (server menolak isinya)
  async function kirimFinance(aksi, data) {
    if (!window.GoogleSheetsSync.isAutoSync() || !window.getAuthToken || !window.getAuthToken()) return { hasil: 'tunda' };
    nomorKirim++; sedangKirim++;
    try {
      const json = await window.GoogleSheetsSync.api(aksi, data);
      if (json.status === 'success') return { hasil: 'ok', json };
      return { hasil: [400, 403, 409, 426].includes(json.code) ? 'tolak' : 'tunda', pesan: json.message || '' };
    } catch (e) {
      console.warn('Data Finance belum terkirim:', e);
      return { hasil: 'tunda' };
    } finally { sedangKirim--; }
  }

  async function kirimJurnal(entries, gantiBukuBesar = false) {
    if (state.demo || !entries.length) return;
    const ids = entries.map(e => e.id), set = new Set(ids);
    let p = bacaFinance();
    // Tandai dulu, supaya isian tetap aman bila tab ditutup sebelum server menjawab
    if (gantiBukuBesar) p.ganti = p.ganti || { dasar: sidikServer.jurnal || '' };
    else p.kirim = [...new Set([...p.kirim, ...ids])];
    p.cek = p.cek.filter(x => !set.has(x));
    simpanFinance(p);

    const studio = !gantiBukuBesar && !bolehFinance('finance_transaksi') && entries.every(e => e.id.startsWith('studio-'));
    let r;
    if (studio) {
      for (const e of entries) { r = await kirimFinance('saveStudioIncome', isiJurnal(e)); if (r.hasil !== 'ok') break; }
    } else r = await kirimFinance('saveFinanceEntries', { entries: entries.map(isiJurnal), gantiBukuBesar });

    p = bacaFinance();
    if (r.hasil !== 'tunda') { if (gantiBukuBesar) p.ganti = null; else p.kirim = p.kirim.filter(x => !set.has(x)); }
    if (r.hasil === 'tolak') p.cek = [...new Set([...p.cek, ...ids])];
    simpanFinance(p);
    if (r.hasil === 'ok') { if (gantiBukuBesar) window.tarikDataTerbaru(true); }
    else showToast(r.hasil === 'tolak' ? 'Jurnal ditolak database: ' + esc(r.pesan) : 'Jurnal tersimpan di browser ini dan akan dikirim ulang ke database.', 'warning');
    render();
    return r.hasil;
  }

  async function kirimTabel(kunci) {
    const t = TABEL_FINANCE[kunci];
    let p = bacaFinance();
    p.tabel[kunci] = p.tabel[kunci] || { dasar: sidikServer[kunci] || '' };
    simpanFinance(p);
    const r = await kirimFinance(t.aksi, { rows: t.baca() });
    if (r.hasil !== 'tunda') { p = bacaFinance(); delete p.tabel[kunci]; simpanFinance(p); }
    if (r.hasil === 'ok') {
      sidikServer[kunci] = sidikTeks(JSON.stringify(t.baca().map(x => t.dariSel(keSel(kunci, x)))));
      if (kunci === 'bukuBesar') localStorage.setItem('inca-buku-besar-dari-database', '1');
      showToast(`✅ ${t.label} tersimpan ke database (${t.baca().length} baris).`, 'success');
    } else showToast(r.hasil === 'tolak' ? `${t.label} ditolak database: ${esc(r.pesan)}` : `${t.label} tersimpan di browser ini dan akan dikirim ulang ke database.`, 'warning');
    render();
    return r.hasil;
  }

  function terapkanJurnal(rows) {
    if (!Array.isArray(rows) || typeof state === 'undefined') return false;
    const berId = rows.filter(r => String(r['ID Jurnal'] || '').trim());
    // Baris yang hanya berisi ID/tanggal (tanpa akun dan nominal) dilewati, bukan menggagalkan semua jurnal
    const terisi = berId.filter(r => String(r['Kode Debit'] || '').trim() || String(r['Kode Kredit'] || '').trim() || Number(r['Nominal (Rp)']));
    const server = terisi.map(r => {
      const e = { id: String(r['ID Jurnal']).trim(), date: tanggalSel(r['Tanggal']), memo: String(r['Keterangan Transaksi'] || ''),
        party: String(r['Pihak Terkait / Rekanan'] || ''), debit: String(r['Kode Debit']), credit: String(r['Kode Kredit']), amount: Number(r['Nominal (Rp)']) };
      if (r['Pembalik Dari']) e.reversalOf = String(r['Pembalik Dari']);
      return e;
    });
    if (!validate({ entries: server })) {
      console.warn('Jurnal dari server tidak dimuat karena ada baris yang tidak valid.');
      if (!peringatanJurnal) showToast('Jurnal keuangan dari server tidak dimuat karena ada baris yang tidak valid.', 'warning');
      peringatanJurnal = true;
      return false;
    }
    const sidik = sidikTeks(JSON.stringify(server));
    sidikServer.jurnal = sidik;
    const p = bacaFinance(), lokal = state.demo ? [] : state.entries;
    if (p.ganti) {
      if (!p.ganti.dasar || p.ganti.dasar === sidik) return false; // belum terkirim, isi browser dipertahankan
      p.ganti = null;
      showToast('Jurnal di database sudah berubah dari perangkat lain. Sinkronkan ulang Buku Besar ke jurnal bila masih diperlukan.', 'warning');
    }
    if (!server.length && lokal.length && !state.dariDatabase) return false;

    const adaDiServer = new Set(server.map(e => e.id));
    if (!state.dariDatabase && lokal.length) {
      // Pertama kali: simpan salinan, dan jangan buang jurnal yang hanya ada di browser ini
      try { if (!localStorage.getItem('INCA_FINANCE_SEBELUM_SINKRON')) localStorage.setItem('INCA_FINANCE_SEBELUM_SINKRON', JSON.stringify(state)); } catch (e) {}
      const kunci = e => [e.date, e.amount, e.memo.trim().toLowerCase()].join('|'), sisa = new Map();
      const lokalPerId = new Set(lokal.map(e => e.id));
      server.filter(e => !lokalPerId.has(e.id)).forEach(e => sisa.set(kunci(e), (sisa.get(kunci(e)) || 0) + 1));
      lokal.filter(e => !adaDiServer.has(e.id) && !p.kirim.includes(e.id)).forEach(e => {
        const n = sisa.get(kunci(e)) || 0;
        if (n) sisa.set(kunci(e), n - 1); else p.cek.push(e.id);
      });
    }
    const idLokal = new Set(lokal.map(e => e.id));
    p.cek = [...new Set(p.cek)].filter(x => idLokal.has(x) && !adaDiServer.has(x));
    p.kirim = p.kirim.filter(x => idLokal.has(x));
    simpanFinance(p);
    const tahan = new Map(lokal.filter(e => p.cek.includes(e.id) || p.kirim.includes(e.id)).map(e => [e.id, e]));
    const entries = server.map(e => tahan.get(e.id) || e).concat([...tahan.values()].filter(e => !adaDiServer.has(e.id)));
    const dibalik = new Set(entries.map(e => e.reversalOf).filter(Boolean));
    entries.forEach((e, i) => { if (dibalik.has(e.id) && !e.reversed) entries[i] = { ...e, reversed: true }; });

    const sebelum = JSON.stringify(state.entries), pertama = !state.dariDatabase;
    if (!persist({ ...state, entries, demo: false, dariDatabase: true })) return false;
    const dilewati = berId.length - terisi.length;
    if (dilewati && pertama) {
      console.warn(`${dilewati} baris jurnal kosong di server dilewati.`);
      setTimeout(() => showToast(`${dilewati} baris jurnal kosong di database dilewati. ${server.length} jurnal dimuat.`, 'warning'), 3500);
    }
    return JSON.stringify(state.entries) !== sebelum;
  }

  function terapkanTabel(kunci, rows) {
    if (!Array.isArray(rows)) return false;
    const t = TABEL_FINANCE[kunci], data = rows.filter(r => String(r['ID'] || '').trim()).map(t.dariSel);
    const sidik = data.length ? sidikTeks(JSON.stringify(data)) : 'kosong', p = bacaFinance();
    const kosongSebelumnya = sidikServer[kunci] === 'kosong';
    sidikServer[kunci] = sidik;
    if (p.tabel[kunci]) {
      if (!p.tabel[kunci].dasar || p.tabel[kunci].dasar === sidik) return false; // belum terkirim, isi browser dipertahankan
      delete p.tabel[kunci]; simpanFinance(p);
      showToast(`${t.label} di database sudah berubah dari perangkat lain. Import ulang file Excel bila masih diperlukan.`, 'warning');
    }
    if (!data.length) return !kosongSebelumnya && t.baca().length > 0; // jangan mengosongkan browser; tampilkan tombol simpan
    if (JSON.stringify(data) === JSON.stringify(t.baca().map(x => t.dariSel(keSel(kunci, x))))) return false;
    try {
      const cadangan = 'INCA_' + kunci.toUpperCase() + '_SEBELUM_SINKRON';
      if (t.baca().length && !localStorage.getItem(cadangan)) localStorage.setItem(cadangan, JSON.stringify(t.baca()));
      t.simpan(data);
    } catch (e) { return false; }
    return true;
  }
  // Bentuk baris lokal seperti baris database, supaya beda urutan kolom tidak dianggap perubahan
  function keSel(kunci, x) {
    const s = { 'ID': x.id, 'Periode': x.sheet || '', 'Tanggal': x.date || '', 'Uang Masuk (Rp)': x.masuk, 'Uang Keluar (Rp)': x.keluar, 'Saldo (Rp)': typeof x.saldo === 'number' ? x.saldo : '' };
    return kunci === 'bukuBesar' ? { ...s, 'Baris': x.row, 'Uraian': x.uraian || '', 'Saldo Pindahan': x.isCarryover ? 'Ya' : 'Tidak' }
      : { ...s, 'No': x.no, 'Tanggal Efektif': x.effectiveDate || '', 'Keterangan': x.keterangan || '' };
  }

  function terapkanFinance(data) {
    const berubah = [terapkanJurnal(data.DB_Keuangan_Jurnal), terapkanTabel('bukuBesar', data.DB_Buku_Besar_Dana), terapkanTabel('pettyCash', data.DB_Petty_Cash)].some(Boolean);
    if (berubah) render();
    return berubah;
  }

  // Kirim ulang isian yang gagal. Dipanggil setelah menarik data, jadi benturan dengan perangkat lain sudah diperiksa.
  async function kirimTertundaFinance() {
    if (sedangKirimUlang) return;
    sedangKirimUlang = true;
    try {
      const p = bacaFinance(), ada = new Map(state.entries.map(e => [e.id, e]));
      if (p.kirim.length) {
        const kirim = p.kirim.map(x => ada.get(x)).filter(Boolean);
        if (kirim.length) await kirimJurnal(kirim);
      }
      if (p.tabel.bukuBesar && bolehFinance('finance_buku_besar')) await kirimTabel('bukuBesar');
      if (p.tabel.pettyCash && bolehFinance('finance_petty_cash')) await kirimTabel('pettyCash');
      if (p.ganti && bolehFinance('finance_buku_besar', 'finance_transaksi')) {
        const bb = state.entries.filter(e => e.id.startsWith('inca-bb-'));
        if (bb.length) await kirimJurnal(bb, true);
      }
    } finally { sedangKirimUlang = false; }
  }

  // Dipakai tombol Keluar: tunggu kiriman yang sedang berjalan, lalu sebutkan data yang belum sampai ke database
  window.dataBelumTerkirim = async function() {
    for (let i = 0; i < 40 && sedangKirim; i++) await new Promise(r => setTimeout(r, 250));
    const p = bacaFinance(), daftar = [], studio = bacaTertunda().length;
    if (sedangKirim) daftar.push('kiriman yang masih berjalan');
    if (!window.GoogleSheetsSync.isAutoSync()) daftar.push('isian selama sinkron otomatis dimatikan');
    if (studio) daftar.push(`${studio} isian Admin Studio`);
    if (typeof state !== 'undefined' && !state.demo) {
      const jurnal = new Set([...p.kirim, ...p.cek]).size;
      if (jurnal) daftar.push(`${jurnal} jurnal keuangan`);
      if (p.ganti) daftar.push('penggantian jurnal Buku Besar');
    }
    Object.keys(TABEL_FINANCE).forEach(k => { if (p.tabel[k] || (sidikServer[k] === 'kosong' && TABEL_FINANCE[k].baca().length)) daftar.push(TABEL_FINANCE[k].label); });
    return daftar;
  };

  window.FinanceCloud = {
    kirimJurnal, kirimTabel,
    simpanYangHanyaLokal: function() {
      const p = bacaFinance(), pilih = state.entries.filter(e => p.cek.includes(e.id));
      if (pilih.length && confirm(`Simpan ${pilih.length} jurnal yang hanya ada di browser ini ke database?\n\nPeriksa dulu daftarnya supaya tidak ada transaksi yang tercatat dua kali.`)) kirimJurnal(pilih);
    },
    pemberitahuan: function(halaman) {
      if (typeof state === 'undefined' || state.demo) return '';
      const p = bacaFinance(), kotak = (teks, tombol = '') => `<div class="notice">${teks} ${tombol}</div>`;
      let h = '';
      Object.keys(TABEL_FINANCE).forEach(k => {
        const t = TABEL_FINANCE[k];
        if (halaman !== t.halaman) return;
        if (p.tabel[k]) h += kotak(`${t.label} terbaru belum terkirim ke database. Akan dicoba lagi otomatis.`);
        else if (sidikServer[k] === 'kosong' && t.baca().length) h += kotak(`${t.label} (${t.baca().length} baris) baru tersimpan di browser ini.`, `<button onclick="FinanceCloud.kirimTabel('${k}')">Simpan ke database</button>`);
      });
      if (halaman === 'Transaksi' || halaman === 'Ringkasan') {
        const tunggu = p.kirim.length + (p.ganti ? 1 : 0);
        if (tunggu) h += kotak('Sebagian jurnal belum terkirim ke database. Akan dicoba lagi otomatis.');
        if (p.cek.length && bolehFinance('finance_transaksi')) h += kotak(`${p.cek.length} jurnal hanya ada di browser ini, belum ada di database.`, '<button onclick="FinanceCloud.simpanYangHanyaLokal()">Simpan ke database</button>');
      }
      return h;
    }
  };

  window.handlePullAllFromCloud = async function(auto = false, includeStudio = true, senyap = false) {
    if (auto !== true && !isAuthorizedSuperAdminWithAllMenus()) {
      alert('🚫 Akses Ditolak: Hanya Super Admin dengan seluruh menu terbuka yang dapat menarik database dari Google Sheets.');
      return;
    }

    if (!senyap && typeof showToast === 'function') showToast('Mengunduh seluruh database dari Google Sheets...', 'info');

    try {

      if (senyap && sedangKirim) { tarikTerakhir = 0; return; }
      const kirimSebelum = nomorKirim;

      const res = await window.GoogleSheetsSync.pullFromCloud();

      // Ada isian baru terkirim atau form dibuka selama mengunduh: tunggu giliran berikutnya
      if (senyap && (nomorKirim !== kirimSebelum || sedangMengisi())) { tarikTerakhir = 0; return; }

      const lama = {};
      TABEL_TARIK.forEach(t => { lama[t] = (window.appState && appState[t]) || []; });
      const sidikLama = senyap ? JSON.stringify(lama) : '';

      if (res && res.status === 'success' && res.data) {

        const financeBerubah = terapkanFinance(res.data);

        if (typeof appState !== 'undefined' && includeStudio) {

          // Simpan sekali salinan data browser sebelum pertama kali diganti data database
          try {
            if (lama.members.length && !localStorage.getItem('INCA_STUDIO_SEBELUM_SINKRON')) {
              localStorage.setItem('INCA_STUDIO_SEBELUM_SINKRON', JSON.stringify(lama));
            }
          } catch (e) {}

          applyExtraTables(res.data);
          terapkanTarif(res.data.DB_Paket);

          // 1. Members (hanya yang valid, abaikan baris rumus kosong)

          if (Array.isArray(res.data.DB_Member) && res.data.DB_Member.length > 0) {

            const validMembers = res.data.DB_Member.filter(r => (r['Nama Lengkap'] || r['Nama Member']) && String(r['Nama Lengkap'] || r['Nama Member']).trim() !== '');

            if (validMembers.length > 0) {

              appState.members = validMembers.map(r => ({

                id: r['ID Member'] || r['Kode Member'],

                memberCode: r['Kode Member'] || r['ID Member'],

                name: r['Nama Lengkap'] || r['Nama Member'] || '',

                phone: r['Nomor WhatsApp'] || '',

                email: r['Email'] || '',

                joinedDate: r['Tanggal Bergabung'] || '',

                packageName: r['Nama Paket'] || r['Paket Aktif'] || 'Belum Ada Paket',

                remainingSessions: Number(r['Sisa Sesi'] !== undefined ? r['Sisa Sesi'] : r['Sisa Kuota Sesi']) || 0,

                totalSessions: Number(r['Total Sesi'] !== undefined ? r['Total Sesi'] : r['Total Kuota Sesi']) || 0,

                status: r['Status'] || r['Status Akun'] || 'active',

                source: r['Sumber'] || r['Sumber Data'] || 'Sistem Web',

                notes: r['Catatan'] || ''

              }));

            }

          }

          // 2. Purchases (hanya yang memiliki ID Member valid)

          if (Array.isArray(res.data.DB_Pembelian) && res.data.DB_Pembelian.length > 0) {

            const validPurchases = res.data.DB_Pembelian.filter(r => (r['ID Member'] || r['Nama Member']) && String(r['ID Member'] || r['Nama Member']).trim() !== '');

            if (validPurchases.length > 0) {

              appState.packagePurchases = validPurchases.map(r => ({

                id: r['ID Transaksi'],

                invoiceNo: r['Nomor Invoice'] || r['ID Transaksi'],

                date: r['Tanggal'],

                memberId: r['ID Member'],

                memberName: r['Nama Member'],

                packageId: r['ID Paket'] || 'pkg-custom',

                packageName: r['Nama Paket'],

                sessions: Number(r['Jumlah Sesi']) || 0,

                normalPrice: Number(r['Harga Normal (Rp)']) || 0,

                discount: Number(r['Diskon (Rp)']) || 0,

                price: Number(r['Total Bayar (Rp)']) || 0,

                paymentMethod: r['Metode Pembayaran'] || 'Transfer BCA',

                paymentStatus: r['Status Pembayaran'] || 'Lunas',

                startDate: r['Mulai Aktif'] || '',

                expireDate: r['Berlaku Sampai'] || '',

                usedSessions: Number(r['Sesi Terpakai']) || 0,

                remainingSessions: Number(r['Sisa Sesi']) || 0,

                status: r['Status'] || r['Status Transaksi'] || 'Aktif'

              }));

            }

          }

          // 3. Jadwal Ploting Sesi (DB_Jadwal)

          if (Array.isArray(res.data.DB_Jadwal) && res.data.DB_Jadwal.length > 0) {

            const validSchedules = res.data.DB_Jadwal.filter(r => (r['Tanggal'] || r['Format Tgl'] || r['ID Jadwal']) && String(r['Tanggal'] || r['Format Tgl'] || r['ID Jadwal']).trim() !== '');

            if (validSchedules.length > 0) {

              appState.schedules = validSchedules.map((r, idx) => {

                let d = r['Tanggal'] || r['Format Tgl'] || '';

                if (typeof d === 'number' || (!isNaN(d) && !isNaN(parseFloat(d)) && String(d).length === 5)) {

                  const serial = parseFloat(d);

                  const utc_days = Math.floor(serial - 25569);

                  const date_info = new Date(utc_days * 86400 * 1000);

                  d = date_info.toISOString().split('T')[0];

                } else if (typeof d === 'string') {

                  const m = d.match(/^\d{4}-\d{2}-\d{2}/);

                  if (m) d = m[0];

                }



                let startTime = '09:00';

                const rawStart = String(r['Jam Mulai'] || r['Jam Sesi'] || '').trim();

                const mStart = rawStart.match(/T(\d{2}):(\d{2})/);

                if (mStart) {

                  startTime = `${mStart[1]}:${mStart[2]}`;

                } else if (/^\d{1,2}:\d{2}/.test(rawStart)) {

                  startTime = rawStart.slice(0, 5).padStart(5, '0');

                }



                let endTime = '10:00';

                const rawEnd = String(r['Jam Selesai'] || '').trim();

                const mEnd = rawEnd.match(/T(\d{2}):(\d{2})/);

                if (mEnd) {

                  endTime = `${mEnd[1]}:${mEnd[2]}`;

                } else if (/^\d{1,2}:\d{2}/.test(rawEnd)) {

                  endTime = rawEnd.slice(0, 5).padStart(5, '0');

                } else {

                  const [sh, sm] = startTime.split(':').map(Number);

                  endTime = `${String(sh + 1).padStart(2, '0')}:${String(sm || 0).padStart(2, '0')}`;

                }



                return {

                  id: r['ID Jadwal'] || ('sch-' + (idx + 1)),

                  date: d,

                  displayDate: d,

                  startTime: startTime,

                  endTime: endTime,

                  classId: r['ID Kelas'] || 'cls-reformer',

                  className: r['Nama Kelas'] || 'Reformer',

                  category: r['Kategori'] || '',

                  coachId: r['ID Coach'] || 'c-1',

                  coachName: r['Nama Coach'] || r['Instruktur'] || 'Coach Yuli',

                  room: r['Ruangan'] || 'Main Pilates Studio (Apparatus Room)',

                  capacity: Number(r['Kapasitas Kuota'] || r['Kapasitas']) || 4,

                  bookedCount: Number(r['Jumlah Terdaftar'] || r['Terdaftar']) || 0,

                  status: r['Status'] || (d < new Date().toISOString().slice(0, 10) ? 'completed' : 'scheduled'),

                  notes: r['Catatan'] || ''

                };

              });

            }

          }



          // 4. Presensi (normalisasi format tanggal nomor serial dan jam)

          if (Array.isArray(res.data.DB_Presensi) && res.data.DB_Presensi.length > 0) {

            const validPresensi = res.data.DB_Presensi.filter(r => (r['Nama Member'] || r['ID Member']) && String(r['Nama Member'] || r['ID Member']).trim() !== '');

            if (validPresensi.length > 0) {

              appState.classAttendances = validPresensi.map((r, idx) => {

                let d = r['Tanggal Sesi'] || r['Tanggal Kelas'] || r['Tanggal'] || '';

                if (typeof d === 'number' || (!isNaN(d) && !isNaN(parseFloat(d)) && String(d).length === 5)) {

                  const serial = parseFloat(d);

                  const utc_days = Math.floor(serial - 25569);

                  const date_info = new Date(utc_days * 86400 * 1000);

                  d = date_info.toISOString().split('T')[0];

                } else if (typeof d === 'string') {

                  const m = d.match(/^\d{4}-\d{2}-\d{2}/);

                  if (m) d = m[0];

                }



                let timeStr = '09:00';

                const rawTime = String(r['Jam Sesi'] || r['Jam Kelas'] || '').trim();

                const mTime = rawTime.match(/T(\d{2}):(\d{2})/);

                if (mTime) {

                  timeStr = `${mTime[1]}:${mTime[2]}`;

                } else if (/^\d{1,2}:\d{2}/.test(rawTime)) {

                  timeStr = rawTime.slice(0, 5).padStart(5, '0');

                } else if (rawTime && !rawTime.includes(':')) {

                  const hr = parseInt(rawTime, 10);

                  if (!isNaN(hr)) timeStr = String(hr).padStart(2, '0') + ':00';

                }



                const st = r['Status Kehadiran'] || 'Hadir';

                const isNoShow = String(st).toLowerCase().includes('no show');

                const rawCheckIn = r['Status Check-In'] || '';

                const checkInStatus = isNoShow ? 'no_show' : (rawCheckIn || (String(st).toLowerCase().includes('menunggu') ? 'booked' : 'checked_in'));



                const clsName = r['Nama Kelas'] || r['Jenis Kelas'] || 'Reformer';

                const coachName = r['Instruktur / Coach'] || r['Instruktur'] || 'Coach Yuli';



                // Tautkan scheduleId ke jadwal yang ada jika belum tersedia

                let schedId = r['ID Jadwal'] || r['scheduleId'] || '';

                if (!schedId && Array.isArray(appState.schedules)) {

                  const matchedSch = appState.schedules.find(s => {

                    const sDate = (s.date || '').slice(0, 10);

                    const sTime = (s.startTime || '').slice(0, 5);

                    return sDate === d && sTime === timeStr;

                  });

                  if (matchedSch) schedId = matchedSch.id;

                }



                return {

                  id: r['ID Presensi'] || ('att-' + (idx + 1)),

                  scheduleId: schedId,

                  date: d,

                  classDate: d,

                  time: timeStr,

                  classTime: timeStr,

                  className: clsName,

                  coachName: coachName,

                  memberId: r['ID Member'] || '',

                  memberName: r['Nama Member'] || '',

                  memberPhone: r['Nomor WhatsApp'] || '',

                  paymentType: r['Tipe Pembayaran'] || 'package',

                  packageName: r['Paket Digunakan'] || 'Paket Pilates',

                  checkInStatus: checkInStatus,

                  checkInTime: r['Waktu Check-In'] || (checkInStatus === 'checked_in' ? timeStr : ''),

                  sessionsDeducted: Number(r['Potong Sesi']) || 1,

                  attendanceStatus: st,

                  notes: r['Catatan'] || ''

                };

              });



              // Pastikan semua presensi memiliki sesi di kalender

              if (typeof window.ensureSchedulesFromAttendances === 'function') {

                window.ensureSchedulesFromAttendances();

              }

            }

          }

          gabungkanDataLama(lama);

        }

        // 4. Users

        if (!senyap && typeof window.fetchUsersFromCloudDb === 'function') {

          await window.fetchUsersFromCloudDb();

        }

        if (typeof saveState === 'function') saveState();

        if (senyap) {
          const baru = {};
          TABEL_TARIK.forEach(t => { baru[t] = appState[t] || []; });
          if (JSON.stringify(baru) === sidikLama) {
            if (financeBerubah) showToast('Data keuangan terbaru sudah dimuat.', 'info');
            return;
          }
        }

        if (typeof renderAdminCurrentTab === 'function') renderAdminCurrentTab();

        if (typeof updateAdminStats === 'function') updateAdminStats();

        if (senyap) showToast('Data terbaru sudah dimuat.', 'info');
        else if (typeof showToast === 'function') showToast(`✅ Sinkronisasi Berhasil: ${appState.members.length} Member, ${appState.packagePurchases.length} Pembelian aktif.`, 'success');

      }

    } catch (e) {

      if (senyap) console.warn('Data terbaru belum bisa ditarik:', e);
      else if (typeof showToast === 'function') showToast('Gagal sinkronisasi dari Cloud: ' + esc(e.message), 'error');

    }

  };



  // Init indicator when DOM is ready

  document.addEventListener('DOMContentLoaded', function() {

    window.GoogleSheetsSync.updateIndicator();

  });

})();

