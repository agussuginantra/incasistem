/**
 * INCA PILATES & MINDFUL MOVEMENT
 * User Management & Role-Based Access Control (RBAC) Module
 * Features:
 * - Gate Login Screen (Portal Masuk sebelum masuk ke sistem)
 * - Session Management (SessionStorage & Remember Me)
 * - Granular Menu Permissions (Admin Studio + INCA Finance)
 * - User CRUD (Tambah, Edit, Hapus, Reset Password, Toggle Aktif/Nonaktif)
 */

// 1. DAFTAR SELURUH HAK AKSES MENU SISTEM (GRANULAR PERMISSIONS)
const SYSTEM_PERMISSIONS = [
  // Modul Admin Studio
  { id: 'studio_dashboard', module: 'Admin Studio', code: '1. Dashboard', label: 'Dashboard & Kalender Bulanan', desc: 'Akses ringkasan KPI dan agenda kalender kelas interaktif' },
  { id: 'studio_members', module: 'Admin Studio', code: '2. Member', label: 'Pengelolaan Database Member', desc: 'Kelola data member, WhatsApp, sisa sesi, dan riwayat paket' },
  { id: 'studio_purchases', module: 'Admin Studio', code: '3. Pembelian', label: 'Pendaftaran & Transaksi Paket', desc: 'Catat pembelian paket member dan status pembayaran' },
  { id: 'studio_packages', module: 'Admin Studio', code: '4. Tarif', label: 'Master Tarif Paket Studio', desc: 'Atur varian paket latihan, harga, dan masa aktif' },
  { id: 'studio_classes', module: 'Admin Studio', code: '5. Kelas', label: 'Master Jenis Kelas Studio', desc: 'Kelola apparatus mesin, durasi sesi, dan kapasitas maksimal 4 orang' },
  { id: 'studio_coaches', module: 'Admin Studio', code: '6. Coach', label: 'Master Coach & Instruktur', desc: 'Kelola instruktur, kontak, sertifikasi, dan rekam jejak' },
  { id: 'studio_checkin', module: 'Admin Studio', code: '7. Presensi', label: 'Presensi & Check-In Kelas', desc: 'Catat kedatangan member dan potong kuota paket / drop-in' },
  { id: 'studio_leads', module: 'Admin Studio', code: '8. Leads', label: 'Leads & Prospek Penawaran', desc: 'Database calon prospek dari Sheet1 dan aksi 1-klik konversi' },
  { id: 'studio_backup', module: 'Admin Studio', code: '9. Master Excel', label: 'Master Excel & Sinkronisasi Data', desc: 'Ekspor Excel, sinkronisasi cerdas, dan cadangan JSON' },
  { id: 'system_users', module: 'Admin Studio', code: '10. Pengguna', label: 'Kelola Pengguna & Hak Akses', desc: 'Atur akun login staf dan matriks izin menu pengguna' },

  // Modul INCA Finance
  { id: 'finance_ringkasan', module: 'INCA Finance', code: 'F-1. Ringkasan', label: 'Ringkasan & Dashboard Keuangan', desc: 'Kondisi keuangan studio, saldo kas, dan pendapatan' },
  { id: 'finance_transaksi', module: 'INCA Finance', code: 'F-2. Transaksi', label: 'Jurnal / Transaksi Keuangan', desc: 'Catat mutasi kas masuk/keluar dan jurnal umum' },
  { id: 'finance_kas_bank', module: 'INCA Finance', code: 'F-3. Kas & Bank', label: 'Kas & Bank Studio', desc: 'Rincian pergerakan rekening bank dan kas likuid' },
  { id: 'finance_buku_besar', module: 'INCA Finance', code: 'F-4. Buku Besar', label: 'Buku Besar (General Ledger)', desc: 'Kartu akun lengkap dengan mutasi debit/kredit' },
  { id: 'finance_petty_cash', module: 'INCA Finance', code: 'F-5. Kas Kecil', label: 'Kas Kecil (Petty Cash Admin)', desc: 'Pengeluaran operasional ruko dan nota kas kecil' },
  { id: 'finance_laporan', module: 'INCA Finance', code: 'F-6. Laporan', label: 'Laporan Laba Rugi & Neraca', desc: 'Laporan laba rugi, telaah rekomendasi, dan cetak PDF' },
  { id: 'finance_proyeksi', module: 'INCA Finance', code: 'F-7. Proyeksi', label: 'Proyeksi Keuangan, BEP & Dividen', desc: 'Hitung estimasi titik impas (BEP) dan pembagian laba 3 owner' },
  { id: 'finance_modal_owner', module: 'INCA Finance', code: 'F-8. Modal', label: 'Modal Owner & Ekuitas', desc: 'Rekapitulasi setoran modal dan porsi kepemilikan owner' },
  { id: 'finance_daftar_akun', module: 'INCA Finance', code: 'F-9. Akun', label: 'Bagan Akun Pembukuan (COA)', desc: 'Struktur kode akun aktiva, kewajiban, modal, pendapatan, beban' },
  { id: 'finance_catatan_sumber', module: 'INCA Finance', code: 'F-10. Sumber', label: 'Catatan Sumber Data & Audit', desc: 'Audit trail rekonsiliasi berkas LPJ dan bank' },
  { id: 'finance_data_backup', module: 'INCA Finance', code: 'F-11. Backup', label: 'Cadangan & Backup Finance', desc: 'Unduh data JSON pembukuan dan pemulihan sistem' }
];

// 2. TEMPLATE PERAN & HAK AKSES STANDAR (ROLE TEMPLATES)
const ROLE_TEMPLATES = {
  owner: {
    key: 'owner',
    label: 'Super Admin / Owner',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    description: 'Akses penuh ke seluruh 10 menu Studio dan 11 menu Finance.',
    permissions: SYSTEM_PERMISSIONS.map(p => p.id)
  },
  admin: {
    key: 'admin',
    label: 'Admin Studio (Operasional)',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    description: 'Akses operasional Studio (Member, Paket, Jadwal, Presensi, Leads, Excel, Pengguna) & Kas Kecil.',
    permissions: [
      'studio_dashboard', 'studio_members', 'studio_purchases', 'studio_packages',
      'studio_classes', 'studio_coaches', 'studio_checkin', 'studio_leads',
      'studio_backup', 'system_users',
      'finance_petty_cash'
    ]
  },
  finance: {
    key: 'finance',
    label: 'Admin Keuangan (Finance)',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    description: 'Akses seluruh modul INCA Finance & pencatatan paket/member.',
    permissions: [
      'studio_dashboard', 'studio_members', 'studio_purchases',
      'finance_ringkasan', 'finance_transaksi', 'finance_kas_bank', 'finance_buku_besar',
      'finance_petty_cash', 'finance_laporan', 'finance_proyeksi', 'finance_modal_owner',
      'finance_daftar_akun', 'finance_catatan_sumber', 'finance_data_backup'
    ]
  },
  coach: {
    key: 'coach',
    label: 'Instruktur / Coach',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    description: 'Akses khusus agenda kalender sesi dan presensi murid.',
    permissions: [
      'studio_dashboard', 'studio_checkin'
    ]
  },
  custom: {
    key: 'custom',
    label: 'Kustom (Pilihan Bebas)',
    badgeClass: 'bg-gray-100 text-gray-800 border-gray-200',
    description: 'Kombinasi hak akses menu ditentukan secara manual.',
    permissions: []
  }
};

// 3. AKUN PENGGUNA hanya disimpan di server (DB_Pengguna). Jangan menulis akun atau
//    kata sandi di file ini: semua isi file JS dapat dibaca siapa pun yang membuka website.

window.SYSTEM_PERMISSIONS = SYSTEM_PERMISSIONS;
window.ROLE_TEMPLATES = ROLE_TEMPLATES;

// Current logged in user object in memory
window.currentAuthUser = null;

// =========================================================================
// 4. AUTHENTICATION & LOGIN GATE FUNCTIONS
// =========================================================================

const AUTH_USER_KEY = 'INCA_AUTH_USER';
const AUTH_REMEMBER_KEY = 'INCA_AUTH_USER_REMEMBERED';
const AUTH_TOKEN_KEY = 'INCA_AUTH_TOKEN';

function getAuthToken() {
  try {
    return sessionStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch (e) { return ''; }
}
window.getAuthToken = getAuthToken;

function saveAuthSession(user, token, remember) {
  try {
    sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    if (remember) {
      localStorage.setItem(AUTH_REMEMBER_KEY, JSON.stringify(user));
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_REMEMBER_KEY);
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch (e) {}
}

function clearAuthSession() {
  try {
    [AUTH_USER_KEY, AUTH_TOKEN_KEY, 'INCA_FINANCE_SESSION'].forEach(k => sessionStorage.removeItem(k));
    [AUTH_REMEMBER_KEY, AUTH_TOKEN_KEY].forEach(k => localStorage.removeItem(k));
  } catch (e) {}
}

function isRememberedSession() {
  try { return !!localStorage.getItem(AUTH_TOKEN_KEY); } catch (e) { return false; }
}

function getActiveAuthUser() {
  if (!getAuthToken()) return null;
  try {
    const raw = sessionStorage.getItem(AUTH_USER_KEY) || localStorage.getItem(AUTH_REMEMBER_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Error reading auth storage:', e);
  }
  return null;
}

// Hanya mengatur tampilan menu. Batas akses data yang sebenarnya ada di server.
function hasPermission(permId) {
  const u = window.currentAuthUser;
  if (!u) return false;
  if (String(u.role || '').toLowerCase() === 'owner') return true;
  return Array.isArray(u.permissions) && u.permissions.includes(permId);
}
window.hasPermission = hasPermission;

/**
 * Validasi Hak Akses Khusus: Menu Integrasi Google Sheets Database
 * Aturan Mutlak:
 * Hanya Super Admin (Owner) yang memiliki SELURUH 21 MENU TERBUKA (FULL PERMISSIONS)
 * yang dapat membuka menu/modal Integrasi Google Sheets Database.
 * Jika Super Admin tidak dengan semua menu terbuka, TIDAK AKAN BISA BUKA.
 * Begitu pula dengan seluruh role lainnya (Admin Studio, Finance, Coach, Custom).
 */
function canAccessCloudDbConfig(user) {
  const u = user || window.currentAuthUser || (typeof getActiveAuthUser === 'function' ? getActiveAuthUser() : null);
  if (!u) return false;

  // 1. Role HARUS Super Admin / Owner
  const role = String(u.role || '').toLowerCase();
  const isSuperAdmin = (role === 'owner' || role === 'super admin' || role === 'superadmin');
  if (!isSuperAdmin) return false;

  // 2. Wajib memiliki daftar permissions berupa array
  if (!Array.isArray(u.permissions)) return false;

  // 3. Seluruh menu sistem HARUS terbuka (semua 21 permissions harus ada di u.permissions)
  const allSysPerms = window.SYSTEM_PERMISSIONS || (typeof SYSTEM_PERMISSIONS !== 'undefined' ? SYSTEM_PERMISSIONS : []);
  if (!allSysPerms || allSysPerms.length === 0) return false;

  return allSysPerms.every(p => u.permissions.includes(p.id));
}
window.canAccessCloudDbConfig = canAccessCloudDbConfig;
window.canOpenCloudDbModal = canAccessCloudDbConfig;

function getSystemAppState() {
  if (typeof window !== 'undefined' && window.appState) return window.appState;
  if (typeof appState !== 'undefined') return appState;
  return { users: [] };
}

// Ambil daftar akun dari server (tanpa kata sandi). Hanya untuk pengelola pengguna.
async function fetchUsersFromCloudDb() {
  if (!window.GoogleSheetsSync || !getAuthToken() || !hasPermission('system_users')) return null;
  try {
    const json = await window.GoogleSheetsSync.api('getTable', { table: 'DB_Pengguna' });
    if (json.status !== 'success' || !Array.isArray(json.rows)) return null;
    getSystemAppState().users = json.rows;
    if (typeof saveState === 'function') saveState();
    if (document.getElementById('usersTableBody')) renderUsersTable();
    return json.rows;
  } catch (err) {
    console.warn('[Cloud DB] fetchUsersFromCloudDb:', err);
  }
  return null;
}

window.fetchUsersFromCloudDb = fetchUsersFromCloudDb;

window.refreshUsersFromCloud = async function() {
  if (typeof showToast === 'function') showToast('Menghubungi Google Sheets DB_Pengguna...', 'info');
  const rows = await fetchUsersFromCloudDb();
  if (rows && rows.length > 0) {
    if (typeof showToast === 'function') showToast(`✅ Berhasil menyinkronkan ${rows.length} akun pengguna dari Google Sheets!`, 'success');
  } else {
    if (typeof showToast === 'function') showToast('Belum dapat mengambil data dari Google Sheets. Periksa koneksi.', 'warning');
  }
};

function showLoginGate() {
  window.currentAuthUser = null;
  const gateEl = document.getElementById('loginGateScreen');
  if (!gateEl) return;
  gateEl.classList.remove('hidden');
  const uInput = document.getElementById('gateUsername');
  if (uInput) uInput.focus();
  if (window.lucide) lucide.createIcons();
}

function showGateAlert(text) {
  const alertEl = document.getElementById('gateAlert');
  const alertText = document.getElementById('gateAlertText');
  if (!alertEl || !alertText) return;
  alertText.textContent = text;
  alertEl.classList.remove('hidden');
}

// Dipanggil saat server menolak token (kedaluwarsa, akun dinonaktifkan, atau sandi diganti)
window.handleSessionExpired = function() {
  if (!window.currentAuthUser) return;
  clearAuthSession();
  showLoginGate();
  showGateAlert('Sesi Anda berakhir. Silakan login kembali.');
};

// Pastikan sesi tersimpan masih berlaku dan perbarui hak aksesnya
async function verifySessionWithServer() {
  try {
    const json = await window.GoogleSheetsSync.api('me');
    if (json.status === 'success' && json.user) {
      window.currentAuthUser = json.user;
      saveAuthSession(json.user, getAuthToken(), isRememberedSession());
      applyUserMenuPermissions();
      fetchUsersFromCloudDb();
    } else {
      window.handleSessionExpired();
    }
  } catch (e) {
    console.warn('Server tidak terjangkau, sesi belum dapat diperiksa:', e);
  }
}

function initAuthGate() {
  ensureUsersInitialized();
  const sessionUser = getActiveAuthUser();
  if (sessionUser && sessionUser.username) {
    window.currentAuthUser = sessionUser;
    const gateEl = document.getElementById('loginGateScreen');
    if (gateEl) gateEl.classList.add('hidden');
    applyUserMenuPermissions();
    if (hasPermission('studio_dashboard')) {
      switchViewMode('admin');
      switchAdminTab('dashboard');
    }
    verifySessionWithServer();
    return true;
  }
  clearAuthSession(); // juga membuang sesi format lama yang memuat kata sandi
  showLoginGate();
  return false;
}

async function handleGateLogin(event) {
  if (event) event.preventDefault();
  const pInput = document.getElementById('gatePassword');
  const username = (document.getElementById('gateUsername')?.value || '').trim().toLowerCase();
  const password = pInput?.value || '';
  const remember = !!document.getElementById('gateRememberMe')?.checked;
  const submitBtn = document.getElementById('gateSubmitBtn');

  if (!username || !password) {
    showGateAlert('Harap isi username dan kata sandi.');
    return;
  }

  showGateAlert('Memeriksa akun...');
  if (submitBtn) submitBtn.disabled = true;
  let json;
  try {
    json = await window.GoogleSheetsSync.api('login', { username, password });
  } catch (e) {
    showGateAlert('Server tidak dapat dihubungi. Login membutuhkan koneksi internet.');
    return;
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }

  if (json.status !== 'success' || !json.token) {
    showGateAlert(json.code ? json.message : 'Server database belum diperbarui ke versi 3.0. Hubungi Owner.');
    if (pInput) { pInput.focus(); pInput.select(); }
    return;
  }
  if (pInput) pInput.value = '';

  if (json.mustChangePassword) {
    const alertEl = document.getElementById('gateAlert');
    if (alertEl) alertEl.classList.add('hidden');
    openFirstPasswordDialog(json.token, password, remember);
    return;
  }
  completeLogin(json.user, json.token, remember);
}

// Login pertama dengan sandi sementara: wajib membuat sandi sendiri
function openFirstPasswordDialog(token, oldPassword, remember) {
  const dlg = document.createElement('dialog');
  dlg.className = 'rounded-2xl p-6 w-full max-w-sm shadow-2xl';
  dlg.innerHTML = `
    <form class="space-y-3 text-xs">
      <h3 class="text-base font-bold text-gray-900">Buat kata sandi baru</h3>
      <p class="text-gray-600">Anda masuk dengan kata sandi sementara. Buat kata sandi Anda sendiri, minimal 8 karakter dan tanpa username.</p>
      <label class="block font-semibold text-gray-700">Kata sandi baru
        <input type="password" name="baru" required minlength="8" autocomplete="new-password" class="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"></label>
      <label class="block font-semibold text-gray-700">Ulangi kata sandi baru
        <input type="password" name="ulang" required minlength="8" autocomplete="new-password" class="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"></label>
      <p data-error role="alert" class="text-red-600"></p>
      <div class="flex justify-end gap-2">
        <button type="button" data-batal class="px-3 py-2 rounded-xl border border-gray-300">Batal</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-sage-700 text-white font-bold">Simpan & masuk</button>
      </div>
    </form>`;
  const form = dlg.querySelector('form');
  const err = dlg.querySelector('[data-error]');
  dlg.querySelector('[data-batal]').onclick = () => dlg.close();
  dlg.addEventListener('close', () => dlg.remove());
  form.onsubmit = async e => {
    e.preventDefault();
    if (form.baru.value !== form.ulang.value) { err.textContent = 'Kedua kata sandi tidak sama.'; return; }
    err.textContent = 'Menyimpan...';
    try {
      const json = await window.GoogleSheetsSync.api('changePassword', { oldPassword, newPassword: form.baru.value }, token);
      if (json.status !== 'success') { err.textContent = json.message; return; }
      dlg.close();
      completeLogin(json.user, json.token, remember);
    } catch (e2) {
      err.textContent = 'Server tidak dapat dihubungi. Coba lagi.';
    }
  };
  document.body.appendChild(dlg);
  dlg.showModal();
}

function completeLogin(user, token, remember) {
  window.currentAuthUser = user;
  saveAuthSession(user, token, remember);

  const alertEl = document.getElementById('gateAlert');
  if (alertEl) alertEl.classList.add('hidden');
  const gateEl = document.getElementById('loginGateScreen');
  if (gateEl) gateEl.classList.add('hidden');

  applyUserMenuPermissions();

  // Route to the first available module/tab
  const hasStudio = SYSTEM_PERMISSIONS.filter(p => p.module === 'Admin Studio').some(p => hasPermission(p.id));
  const hasFinance = SYSTEM_PERMISSIONS.filter(p => p.module === 'INCA Finance').some(p => hasPermission(p.id));

  if (hasStudio) {
    switchViewMode('admin');
    if (hasPermission('studio_dashboard')) {
      switchAdminTab('dashboard');
    } else {
      const firstStudioTab = ['members', 'purchases', 'packages', 'classes', 'coaches', 'checkin', 'leads', 'backup', 'users']
        .find(t => hasPermission('studio_' + (t === 'checkin' ? 'checkin' : t === 'users' ? 'system_users' : t)));
      if (firstStudioTab) switchAdminTab(firstStudioTab);
    }
  } else if (hasFinance) {
    switchViewMode('finance', true);
  }

  if (window.lucide) lucide.createIcons();
  if (window.initAllStudioSearchableSelects) window.initAllStudioSearchableSelects();
  if (typeof updateMasterTopBannerStats === 'function') updateMasterTopBannerStats();

  showToast(`Selamat datang, ${esc(user.name)}! Anda berhasil login sebagai ${esc(user.roleLabel || user.role)}.`, 'success');
  if (typeof window.autoPullIfLocalEmpty === 'function') window.autoPullIfLocalEmpty();
  fetchUsersFromCloudDb();
}

// Pengaturan yang tidak memuat data member atau transaksi; asumsi BEP hanya tersimpan di perangkat ini
const SIMPANAN_TETAP = ['INCA_GOOGLE_SHEETS_URL', 'INCA_GOOGLE_SHEETS_AUTO_SYNC', 'inca-asumsi-bep'];
function hapusSalinanData() {
  try { Object.keys(localStorage).filter(k => /^inca[-_]/i.test(k) && !SIMPANAN_TETAP.includes(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
}

// Data yang memang tidak punya kolom di database: alamat dan tanggal lahir, serta isi salinan lama yang tidak ada di data sekarang
function dataHanyaDiPerangkat() {
  const s = getSystemAppState(), daftar = [];
  const profil = (s.members || []).filter(m => m.address || m.birthDate).length;
  if (profil) daftar.push(`alamat atau tanggal lahir ${profil} member`);
  try {
    const lama = JSON.parse(localStorage.getItem('INCA_STUDIO_SEBELUM_SINKRON')) || {};
    const n = ['members', 'packagePurchases', 'classAttendances'].reduce((j, t) => {
      const ada = new Set((s[t] || []).map(x => String(x.id)));
      return j + (lama[t] || []).filter(x => !ada.has(String(x.id))).length;
    }, 0);
    if (n) daftar.push(`${n} baris data lama yang tidak ada di database`);
  } catch (e) {}
  return daftar;
}

let sedangKeluar = false;
async function logoutSystem() {
  if (sedangKeluar) return;
  sedangKeluar = true;
  try {
    showToast('Memeriksa data yang belum terkirim...', 'info');
    const tertunda = window.dataBelumTerkirim ? await window.dataBelumTerkirim() : [];
    let hapus = !tertunda.length;
    if (tertunda.length) {
      if (!confirm(`Belum terkirim ke database: ${tertunda.join(', ')}.\n\nOK: keluar. Salinan data tetap disimpan di perangkat ini supaya tidak hilang.\nBatal: tetap masuk.`)) return;
    } else {
      const lokal = dataHanyaDiPerangkat();
      if (lokal.length) hapus = confirm(`Hanya tersimpan di perangkat ini, tidak ada di database: ${lokal.join(', ')}.\n\nOK: keluar dan hapus permanen dari perangkat ini.\nBatal: keluar, salinan data tetap disimpan di perangkat ini.`);
    }
    if (getAuthToken()) await Promise.race([window.GoogleSheetsSync.api('logout').catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
    window.currentAuthUser = null;
    clearAuthSession();
    if (hapus) {
      hapusSalinanData();
      window.addEventListener('pagehide', hapusSalinanData); // bila ada proses yang sempat menyimpan lagi
    }
    try { sessionStorage.setItem('INCA_BARU_KELUAR', hapus ? 'hapus' : 'simpan'); } catch (e) {}
    window.location.reload(); // mengosongkan data yang masih ada di halaman
  } finally { sedangKeluar = false; }
}

document.addEventListener('DOMContentLoaded', () => {
  let cara = '';
  try { cara = sessionStorage.getItem('INCA_BARU_KELUAR'); sessionStorage.removeItem('INCA_BARU_KELUAR'); } catch (e) {}
  if (cara) setTimeout(() => showToast(cara === 'hapus' ? 'Anda telah keluar. Salinan data di perangkat ini sudah dihapus.' : 'Anda telah keluar. Salinan data masih tersimpan di perangkat ini.', cara === 'hapus' ? 'info' : 'warning'), 300);
});

function applyUserMenuPermissions() {
  const user = window.currentAuthUser;
  if (!user) return;

  // 1. Update Master Header
  const nameEl = document.getElementById('headerUserDisplayName');
  const roleEl = document.getElementById('headerUserRoleBadge');
  const avatarEl = document.getElementById('headerUserAvatar');
  
  if (nameEl) nameEl.textContent = user.name || user.username;
  if (roleEl) {
    const tpl = ROLE_TEMPLATES[user.role] || ROLE_TEMPLATES.custom;
    roleEl.textContent = user.roleLabel || tpl.label;
    roleEl.className = `text-[9.5px] px-2 py-0.5 rounded-full font-bold border ${tpl.badgeClass}`;
  }
  if (avatarEl) {
    const initials = (user.name || user.username || 'U').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
    avatarEl.textContent = initials;
  }

  // 2. Filter Portal Switchers (Admin Studio vs INCA Finance)
  const hasStudio = SYSTEM_PERMISSIONS.filter(p => p.module === 'Admin Studio').some(p => hasPermission(p.id));
  const hasFinance = SYSTEM_PERMISSIONS.filter(p => p.module === 'INCA Finance').some(p => hasPermission(p.id));

  const btnAdmin = document.getElementById('btnSwitchToAdmin');
  const btnFinance = document.getElementById('btnSwitchToFinance');
  if (btnAdmin) btnAdmin.style.display = hasStudio ? 'inline-flex' : 'none';
  if (btnFinance) btnFinance.style.display = hasFinance ? 'inline-flex' : 'none';

  // 3. Filter Admin Studio Tabs
  const studioTabPermMap = {
    'dashboard': 'studio_dashboard',
    'members': 'studio_members',
    'purchases': 'studio_purchases',
    'packages': 'studio_packages',
    'classes': 'studio_classes',
    'coaches': 'studio_coaches',
    'checkin': 'studio_checkin',
    'booking': 'studio_checkin',
    'leads': 'studio_leads',
    'backup': 'studio_backup',
    'users': 'system_users'
  };

  Object.entries(studioTabPermMap).forEach(([tabKey, permId]) => {
    const btn = document.getElementById('adminTabBtn' + tabKey.charAt(0).toUpperCase() + tabKey.slice(1));
    if (btn) {
      btn.style.display = hasPermission(permId) ? 'inline-flex' : 'none';
    }
  });

  // 4. Filter Finance Navigation sidebar if loaded
  if (typeof window.filterFinanceNavigationByPermissions === 'function') {
    window.filterFinanceNavigationByPermissions();
  }

  // 5. Update Cloud DB Indicator Access & Tooltip
  if (window.GoogleSheetsSync && typeof window.GoogleSheetsSync.updateIndicator === 'function') {
    window.GoogleSheetsSync.updateIndicator();
  }
}

// =========================================================================
// 5. USER MANAGEMENT CRUD & UI CONTROLLER (TAB 10)
// =========================================================================

function ensureUsersInitialized() {
  const state = getSystemAppState();
  if (!Array.isArray(state.users)) state.users = [];
}

function renderUsersTable() {
  ensureUsersInitialized();
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;

  const searchVal = (document.getElementById('searchUserInput')?.value || '').toLowerCase();
  const roleFilter = document.getElementById('filterUserRole')?.value || 'all';

  const state = getSystemAppState();
  const filtered = (state.users || []).filter(u => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (searchVal) {
      const matchName = (u.name || '').toLowerCase().includes(searchVal);
      const matchUser = (u.username || '').toLowerCase().includes(searchVal);
      const matchPhone = (u.phone || '').includes(searchVal);
      if (!matchName && !matchUser && !matchPhone) return false;
    }
    return true;
  });

  updateUserStats();

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-gray-400">Tidak ada akun pengguna yang sesuai dengan filter pencarian.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((u, idx) => {
    const tpl = ROLE_TEMPLATES[u.role] || ROLE_TEMPLATES.custom;
    const isOwner = u.role === 'owner';
    const isCurrent = window.currentAuthUser && window.currentAuthUser.id === u.id;
    const totalPerms = Array.isArray(u.permissions) ? u.permissions.length : 0;
    const isAll = totalPerms >= SYSTEM_PERMISSIONS.length || isOwner;
    const studioCount = (u.permissions || []).filter(p => p.startsWith('studio_') || p === 'system_users').length;
    const financeCount = (u.permissions || []).filter(p => p.startsWith('finance_')).length;

    return `
      <tr class="hover:bg-gray-50/80 transition text-xs">
        <td class="py-3 px-4">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-full bg-sage-100 text-sage-800 font-bold flex items-center justify-center shrink-0 border border-sage-200">
              ${(u.name || u.username).substring(0, 2).toUpperCase()}
            </div>
            <div>
              <div class="font-bold text-gray-900 flex items-center gap-1.5">
                ${esc(u.name)}
                ${isCurrent ? '<span class="bg-blue-100 text-blue-700 text-[9px] px-1.5 py-0.2 rounded font-semibold">Anda</span>' : ''}
              </div>
              <div class="text-[11px] font-mono text-gray-500">@${esc(u.username)}</div>
            </div>
          </div>
        </td>
        <td class="py-3 px-3">
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${tpl.badgeClass}">
            ${esc(u.roleLabel || tpl.label)}
          </span>
          <div class="text-[10px] text-gray-400 mt-0.5">${esc(tpl.description || '')}</div>
        </td>
        <td class="py-3 px-3">
          ${isAll ? `
            <span class="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full font-bold text-[10.5px] inline-flex items-center gap-1">
              <i data-lucide="check-check" class="w-3 h-3 text-emerald-600"></i> Semua Akses (21 Menu)
            </span>
          ` : `
            <div class="flex flex-wrap gap-1">
              <span class="bg-sage-50 text-sage-800 border border-sage-200 px-2 py-0.5 rounded text-[10px] font-semibold">
                ${studioCount} Menu Studio
              </span>
              <span class="bg-purple-50 text-purple-800 border border-purple-200 px-2 py-0.5 rounded text-[10px] font-semibold">
                ${financeCount} Menu Finance
              </span>
            </div>
          `}
        </td>
        <td class="py-3 px-3 font-mono text-gray-600">
          ${esc(u.phone || '-')}
        </td>
        <td class="py-3 px-3">
          <button type="button" onclick="toggleUserStatus('${u.id}')" ${isOwner ? 'disabled title="Akun Owner tidak dapat dinonaktifkan"' : ''} class="cursor-pointer transition">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${u.active !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}">
              <span class="w-1.5 h-1.5 rounded-full ${u.active !== false ? 'bg-emerald-600' : 'bg-red-600'}"></span>
              ${u.active !== false ? 'Aktif' : 'Nonaktif'}
            </span>
          </button>
        </td>
        <td class="py-3 px-4 text-right space-x-1 whitespace-nowrap">
          <button onclick="openEditUserModal('${u.id}')" class="px-2 py-1 text-xs font-semibold text-sage-700 bg-sage-50 hover:bg-sage-100 border border-sage-200 rounded-lg transition inline-flex items-center gap-1" title="Ubah Profil & Hak Akses">
            <i data-lucide="shield" class="w-3.5 h-3.5"></i> Hak Akses
          </button>
          <button onclick="promptResetPassword('${u.id}')" class="px-2 py-1 text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition inline-flex items-center gap-1" title="Reset Kata Sandi">
            <i data-lucide="key" class="w-3.5 h-3.5"></i> Sandi
          </button>
          ${!isCurrent ? `
            <button onclick="deleteUser('${u.id}')" class="px-2 py-1 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition inline-flex items-center gap-1" title="Hapus Pengguna">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          ` : ''}
        </td>
      </tr>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

function updateUserStats() {
  ensureUsersInitialized();
  const totalEl = document.getElementById('statTotalUsers');
  const ownerEl = document.getElementById('statOwnerUsers');
  const adminEl = document.getElementById('statAdminUsers');
  const financeEl = document.getElementById('statFinanceUsers');
  const coachEl = document.getElementById('statCoachUsers');

  const state = getSystemAppState();
  if (totalEl) totalEl.textContent = (state.users || []).length;
  if (ownerEl) ownerEl.textContent = (state.users || []).filter(u => u.role === 'owner').length;
  if (adminEl) adminEl.textContent = (state.users || []).filter(u => u.role === 'admin').length;
  if (financeEl) financeEl.textContent = (state.users || []).filter(u => u.role === 'finance').length;
  if (coachEl) coachEl.textContent = (state.users || []).filter(u => u.role === 'coach').length;
}

function setUserPasswordRequired(required) {
  const el = document.getElementById('umPassword');
  el.required = required;
  el.placeholder = required ? 'Sandi sementara, minimal 8 karakter' : 'Kosongkan bila tidak diubah';
}

function openAddUserModal() {
  const form = document.getElementById('userForm');
  if (form) form.reset();
  
  document.getElementById('umUserId').value = '';
  setUserPasswordRequired(true);
  document.getElementById('umModalTitle').textContent = 'Tambah Pengguna Baru & Hak Akses';
  document.getElementById('umUsername').readOnly = false;
  document.getElementById('umRoleTemplate').value = 'admin';
  document.getElementById('umActive').checked = true;

  // Apply default 'admin' template checkboxes
  applyTemplateToCheckboxes('admin');

  document.getElementById('userModal').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function openEditUserModal(userId) {
  ensureUsersInitialized();
  const state = getSystemAppState();
  const user = (state.users || []).find(u => u.id === userId);
  if (!user) return;

  document.getElementById('umUserId').value = user.id;
  document.getElementById('umFullName').value = user.name || '';
  document.getElementById('umUsername').value = user.username || '';
  document.getElementById('umUsername').readOnly = (user.role === 'owner'); // prevent changing owner username
  document.getElementById('umPhone').value = user.phone || '';
  document.getElementById('umPassword').value = '';
  setUserPasswordRequired(false);
  document.getElementById('umRoleTemplate').value = user.role || 'custom';
  document.getElementById('umActive').checked = (user.active !== false);

  document.getElementById('umModalTitle').textContent = `Ubah Pengguna & Hak Akses: @${user.username}`;

  // Check the checkboxes according to user's permissions
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  SYSTEM_PERMISSIONS.forEach(p => {
    const cb = document.getElementById('perm_' + p.id);
    if (cb) {
      cb.checked = perms.includes(p.id) || (user.role === 'owner');
    }
  });

  document.getElementById('userModal').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function closeUserModal() {
  const modal = document.getElementById('userModal');
  if (modal) modal.classList.add('hidden');
}

function handleRoleTemplateChange() {
  const tplKey = document.getElementById('umRoleTemplate').value;
  applyTemplateToCheckboxes(tplKey);
}

function applyTemplateToCheckboxes(tplKey) {
  const tpl = ROLE_TEMPLATES[tplKey];
  if (!tpl) return;

  if (tplKey === 'custom') return; // don't touch checkboxes on custom

  SYSTEM_PERMISSIONS.forEach(p => {
    const cb = document.getElementById('perm_' + p.id);
    if (cb) {
      cb.checked = tpl.permissions.includes(p.id);
    }
  });
}

function selectAllPermissions(moduleName) {
  SYSTEM_PERMISSIONS.filter(p => !moduleName || p.module === moduleName).forEach(p => {
    const cb = document.getElementById('perm_' + p.id);
    if (cb) cb.checked = true;
  });
  document.getElementById('umRoleTemplate').value = 'custom';
}

function deselectAllPermissions(moduleName) {
  SYSTEM_PERMISSIONS.filter(p => !moduleName || p.module === moduleName).forEach(p => {
    const cb = document.getElementById('perm_' + p.id);
    if (cb) cb.checked = false;
  });
  document.getElementById('umRoleTemplate').value = 'custom';
}

// Simpan ke server lebih dulu; daftar di layar hanya berubah bila server menyetujui.
async function sendUserChange(action, data, successText) {
  let json;
  try {
    json = await window.GoogleSheetsSync.api(action, data);
  } catch (e) {
    alert('Server tidak dapat dihubungi. Perubahan belum disimpan.');
    return false;
  }
  if (json.status !== 'success') {
    alert(json.message || 'Perubahan ditolak server.');
    return false;
  }
  showToast(successText, 'success');
  await fetchUsersFromCloudDb();
  return true;
}

async function saveUser(event) {
  if (event) event.preventDefault();

  const id = document.getElementById('umUserId').value;
  const name = document.getElementById('umFullName').value.trim();
  const username = document.getElementById('umUsername').value.trim().toLowerCase();
  const password = document.getElementById('umPassword').value;
  const role = document.getElementById('umRoleTemplate').value;

  if (!name || !username || (!id && !password)) {
    alert('Nama lengkap, username, dan kata sandi sementara wajib diisi.');
    return;
  }

  const permissions = SYSTEM_PERMISSIONS
    .filter(p => document.getElementById('perm_' + p.id)?.checked)
    .map(p => p.id);

  const ok = await sendUserChange('saveUser', {
    id: id || 'usr-' + Date.now(),
    name, username, password, role, permissions,
    roleLabel: (ROLE_TEMPLATES[role] || ROLE_TEMPLATES.custom).label,
    phone: document.getElementById('umPhone').value.trim(),
    active: document.getElementById('umActive').checked
  }, `Akun @${esc(username)} tersimpan.`);
  if (!ok) return;
  closeUserModal();
  if (window.currentAuthUser && window.currentAuthUser.id === id) verifySessionWithServer();
}

async function promptResetPassword(userId) {
  const user = (getSystemAppState().users || []).find(u => u.id === userId);
  if (!user) return;
  const newPass = prompt(`Kata sandi sementara untuk @${user.username} (minimal 8 karakter). Pengguna wajib menggantinya saat login berikutnya:`);
  if (!newPass) return;
  await sendUserChange('saveUser', { ...user, password: newPass }, `Kata sandi sementara @${esc(user.username)} tersimpan.`);
}

async function toggleUserStatus(userId) {
  const user = (getSystemAppState().users || []).find(u => u.id === userId);
  if (!user) return;
  if (user.role === 'owner') {
    alert('Akun Owner tidak dapat dinonaktifkan.');
    return;
  }
  const active = user.active === false;
  await sendUserChange('saveUser', { ...user, active }, `Status pengguna @${esc(user.username)} kini: ${active ? 'Aktif' : 'Nonaktif'}`);
}

async function deleteUser(userId) {
  const user = (getSystemAppState().users || []).find(u => u.id === userId);
  if (!user) return;
  if (!confirm(`Hapus akun @${user.username} (${user.name})? Akses masuk dicabut secara permanen.`)) return;
  await sendUserChange('deleteUser', { id: user.id }, `Pengguna @${esc(user.username)} dihapus.`);
}

// Ganti kata sandi akun sendiri (menu Master Excel & Backup)
async function changeOwnPassword(event) {
  event.preventDefault();
  const oldEl = document.getElementById('ownOldPassword');
  const newEl = document.getElementById('ownNewPassword');
  try {
    const json = await window.GoogleSheetsSync.api('changePassword', { oldPassword: oldEl.value, newPassword: newEl.value });
    if (json.status !== 'success') { showToast(esc(json.message), 'warning'); return; }
    window.currentAuthUser = json.user;
    saveAuthSession(json.user, json.token, isRememberedSession());
    oldEl.value = newEl.value = '';
    showToast('Kata sandi Anda berhasil diganti.', 'success');
  } catch (e) {
    showToast('Server tidak dapat dihubungi. Kata sandi belum diganti.', 'warning');
  }
}
window.changeOwnPassword = changeOwnPassword;

// Global expose
window.initAuthGate = initAuthGate;
window.handleGateLogin = handleGateLogin;
window.logoutSystem = logoutSystem;
window.applyUserMenuPermissions = applyUserMenuPermissions;
window.renderUsersTable = renderUsersTable;
window.openAddUserModal = openAddUserModal;
window.openEditUserModal = openEditUserModal;
window.closeUserModal = closeUserModal;
window.handleRoleTemplateChange = handleRoleTemplateChange;
window.selectAllPermissions = selectAllPermissions;
window.deselectAllPermissions = deselectAllPermissions;
window.saveUser = saveUser;
window.promptResetPassword = promptResetPassword;
window.toggleUserStatus = toggleUserStatus;
window.deleteUser = deleteUser;
window.fetchUsersFromCloudDb = fetchUsersFromCloudDb;
window.refreshUsersFromCloud = refreshUsersFromCloud;
