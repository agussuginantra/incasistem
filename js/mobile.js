/* Tampilan HP: kalender ringkas, menu bawah, dan tabel menjadi kartu. Aturan tampilannya di css/mobile.css. */
(function () {
  'use strict';
  const hp = window.matchMedia('(max-width: 1023px)');
  const el = id => document.getElementById(id);
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  /** Jalankan sesuatu setelah fungsi bawaan sistem selesai. */
  function sesudah(nama, lanjut) {
    const asli = window[nama];
    if (typeof asli !== 'function') return;
    window[nama] = function () { const hasil = asli.apply(this, arguments); lanjut(); return hasil; };
  }

  // ---------- Kalender ----------
  const WARNA = [['cadillac', '#9333ea'], ['tower', '#d97706'], ['chair', '#2563eb'], ['wheel', '#e11d48'], ['props', '#0891b2'], ['yoga', '#0d9488'], ['mat', '#059669'], ['reformer', '#55806a']];
  const warna = s => { const n = ((s.category || '') + ' ' + (s.className || '')).toLowerCase(); return (WARNA.find(w => n.includes(w[0])) || [0, '#6b7280'])[1]; };
  const iso = (t, b, h) => `${t}-${String(b + 1).padStart(2, '0')}-${String(h).padStart(2, '0')}`;
  let hariPilih = '', bulanAwalDipasang = false;

  function lolosFilter(s) {
    const coach = el('calendarFilterCoach')?.value || 'all', kelas = el('calendarFilterClass')?.value || 'all';
    if (coach !== 'all' && s.coachId !== coach) return false;
    return kelas === 'all' || (s.category || '').toLowerCase().includes(kelas) || (s.className || '').toLowerCase().includes(kelas);
  }
  // Aturan peserta sama dengan kartu di kalender laptop
  function pesertaSesi(s, tgl) {
    const jam = (s.startTime || '').slice(0, 5), kelas = (s.className || '').toLowerCase();
    return (appState.classAttendances || []).filter(a => {
      if (a.checkInStatus === 'cancelled' || a.status === 'cancelled' || a.attendanceStatus === 'Dibatalkan') return false;
      if (a.scheduleId && a.scheduleId === s.id) return true;
      const k = (a.className || '').toLowerCase();
      return (a.time || a.classTime || '').slice(0, 5) === jam && parseDateToISO(a.date || a.classDate) === tgl && (!k || !kelas || k.includes(kelas) || kelas.includes(k));
    });
  }
  function kalenderHp() {
    const wadah = el('scheduleCalendarContainer');
    if (!wadah) return;
    if (typeof ensureSchedulesFromAttendances === 'function') ensureSchedulesFromAttendances();
    const kini = getTodayString();
    if (!bulanAwalDipasang) { bulanAwalDipasang = true; appState.calendarYear = +kini.slice(0, 4); appState.calendarMonth = +kini.slice(5, 7) - 1; }
    let kotak = el('kalenderHp');
    if (!kotak) { kotak = document.createElement('div'); kotak.id = 'kalenderHp'; wadah.children[0].after(kotak); }
    const th = appState.calendarYear, bl = appState.calendarMonth, jumlah = new Date(th, bl + 1, 0).getDate(), geser = (new Date(th, bl, 1).getDay() + 6) % 7;
    el('calendarMonthYearText').textContent = `${BULAN[bl]} ${th}`;
    const perHari = {};
    appState.schedules.forEach(s => { const t = parseDateToISO(s.date); if (t && t.startsWith(iso(th, bl, 1).slice(0, 8)) && lolosFilter(s)) (perHari[t] = perHari[t] || []).push(s); });
    if (!hariPilih.startsWith(iso(th, bl, 1).slice(0, 8))) hariPilih = kini.startsWith(iso(th, bl, 1).slice(0, 8)) ? kini : Object.keys(perHari).sort()[0] || iso(th, bl, 1);

    let sel = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(h => `<span>${h}</span>`).join('');
    for (let i = 0; i < geser; i++) sel += '<span></span>';
    for (let h = 1; h <= jumlah; h++) {
      const t = iso(th, bl, h), isi = perHari[t] || [], titik = [...new Set(isi.map(warna))].slice(0, 4);
      sel += `<button type="button" data-hari="${t}" class="${isi.length ? '' : 'kosong'} ${t === kini ? 'kini' : ''}" aria-pressed="${t === hariPilih}" aria-label="${h} ${BULAN[bl]}, ${isi.length} kelas">${h}<span class="kh-titik" style="padding:0">${titik.map(w => `<i style="background:${w}"></i>`).join('')}</span></button>`;
    }
    const d = new Date(hariPilih + 'T00:00:00'), kelas = (perHari[hariPilih] || []).sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
    const daftar = kelas.map((s, i) => {
      const p = pesertaSesi(s, hariPilih), penuh = p.length >= s.capacity;
      return `<button type="button" class="kh-kelas" data-kelas="${i}"><time>${esc(s.startTime)}</time><b><i style="background:${warna(s)}"></i>${esc(s.className)}</b><em class="${penuh ? 'penuh' : p.length ? 'isi' : ''}">${p.length}/${esc(s.capacity)}${penuh ? ' penuh' : ''}</em>
        <small>${esc(s.coachName || 'Coach belum diisi')}${p.length ? '<br>' + esc(p.map(a => (a.memberName || '').split(' ')[0]).join(', ')) : ''}</small></button>`;
    }).join('');
    kotak.innerHTML = `<div class="kh-kisi">${sel}</div><div class="kh-judul"><h4>${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}</h4><button type="button" data-tambah>+ Tambah sesi</button></div>${daftar || '<p class="kh-kosong">Tidak ada kelas di hari ini.</p>'}`;
    kotak.querySelectorAll('[data-hari]').forEach(b => { b.onclick = () => { hariPilih = b.dataset.hari; kalenderHp(); kotak.querySelector(`[data-hari="${hariPilih}"]`).focus({ preventScroll: true }); }; });
    kotak.querySelectorAll('[data-kelas]').forEach(b => { b.onclick = () => openScheduleDetailModal(kelas[b.dataset.kelas].id); });
    kotak.querySelector('[data-tambah]').onclick = () => openAddScheduleModalForDate(hariPilih);
  }
  const kalenderLaptop = window.renderCalendarGrid;
  window.renderCalendarGrid = function () { return hp.matches ? kalenderHp() : kalenderLaptop.apply(this, arguments); };
  const keHariIni = window.jumpToTodayCalendar;
  window.jumpToTodayCalendar = function () { hariPilih = getTodayString(); return keHariIni.apply(this, arguments); };

  // ---------- Tabel menjadi kartu, 30 baris dulu ----------
  const BATAS = 30;
  function pasangKartu(badan) {
    const tabel = badan.closest('table'), judul = [...tabel.querySelectorAll('thead th')].map(t => t.textContent.trim());
    const lagi = document.createElement('button');
    let batas = BATAS;
    lagi.type = 'button'; lagi.className = 'hp-lagi'; tabel.classList.add('hp-kartu'); tabel.after(lagi);
    const potong = () => {
      const baris = badan.rows, sisa = baris.length - batas;
      for (let i = 0; i < baris.length; i++) baris[i].classList.toggle('hp-sembunyi', i >= batas);
      lagi.classList.toggle('ada', sisa > 0); lagi.textContent = `Tampilkan lagi (${sisa} tersisa)`;
    };
    const tandai = () => {
      for (const tr of badan.rows) for (let i = 0; i < tr.cells.length; i++) if (tr.cells[i].colSpan === 1 && judul[i]) tr.cells[i].dataset.label = judul[i];
      batas = BATAS; potong();
    };
    lagi.onclick = () => { batas += BATAS; potong(); };
    new MutationObserver(tandai).observe(badan, { childList: true }); tandai();
  }
  document.querySelectorAll('#adminDashboardView tbody[id], #sdmParticipantsTableBody').forEach(pasangKartu);

  // ---------- Menu bawah ----------
  const UTAMA = {
    studio: [['Dashboard', 'Kalender', 'calendar-days'], ['Members', 'Member', 'users'], ['Checkin', 'Check-in', 'check-square'], ['Booking', 'Booking', 'calendar-check']],
    keuangan: [['Ringkasan', 'Ringkasan', 'layout-dashboard'], ['Transaksi', 'Transaksi', 'receipt'], ['Buku besar', 'Buku besar', 'book-open'], ['Laporan', 'Laporan', 'file-text']]
  };
  const bar = document.createElement('nav'), menu = document.createElement('dialog');
  bar.id = 'hpNav'; bar.setAttribute('aria-label', 'Menu utama'); menu.id = 'hpMenu'; document.body.append(bar, menu);
  function sumber() {
    const uang = !el('financeView').classList.contains('hidden');
    const tombol = [...document.querySelectorAll(uang ? '#nav button' : '.admin-tab-btn')].filter(b => b.style.display !== 'none' && !b.hidden);
    return { uang, daftar: tombol.map(b => {
      const teks = b.textContent.replace(/\s+/g, ' ').trim().replace(/^\d+\.\s*/, '').replace(/^[^A-Za-z]+/, '');
      return { b, teks, kunci: uang ? teks : b.id.replace('adminTabBtn', ''), aktif: b.classList.contains('active') };
    }) };
  }
  function gambarNav() {
    const { uang, daftar } = sumber(), pilih = UTAMA[uang ? 'keuangan' : 'studio'].map(u => ({ u, m: daftar.find(x => x.kunci === u[0]) })).filter(x => x.m);
    bar.className = uang ? 'keuangan' : '';
    const diLuar = daftar.some(x => x.aktif) && !pilih.some(x => x.m.aktif);
    bar.innerHTML = pilih.map((x, i) => `<button type="button" data-i="${i}" ${x.m.aktif ? 'aria-current="page"' : ''}><i data-lucide="${x.u[2]}"></i>${x.u[1]}</button>`).join('') + `<button type="button" data-lain ${diLuar ? 'aria-current="page"' : ''}><i data-lucide="menu"></i>Lainnya</button>`;
    bar.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => buka(pilih[b.dataset.i].m); });
    bar.querySelector('[data-lain]').onclick = bukaMenu;
    if (window.lucide) lucide.createIcons();
  }
  function buka(m) { menu.close(); m.b.click(); window.scrollTo(0, 0); gambarNav(); }
  function bukaMenu() {
    const { uang, daftar } = sumber();
    menu.innerHTML = `<h3>${uang ? 'Menu INCA Finance' : 'Menu Admin Studio'}</h3>` + daftar.map((x, i) => `<button type="button" data-i="${i}" ${x.aktif ? 'aria-current="page"' : ''}>${esc(x.teks)}</button>`).join('') + '<button type="button" class="tutup">Tutup</button>';
    menu.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => buka(daftar[b.dataset.i]); });
    menu.querySelector('.tutup').onclick = () => menu.close(); menu.showModal();
  }
  menu.addEventListener('click', e => { if (e.target === menu) menu.close(); });
  ['switchAdminTab', 'switchViewMode', 'applyUserMenuPermissions'].forEach(n => sesudah(n, gambarNav));
  // Halaman Finance digambar ulang setiap kali: perbarui menu dan beri ruang geser pada tabel laporan
  new MutationObserver(() => {
    document.querySelectorAll('#content table').forEach(t => { if (!t.closest('.tablewrap, .hp-geser')) { const w = document.createElement('div'); w.className = 'hp-geser'; t.before(w); w.append(t); }
      if (!t.dataset.hp && t.tBodies[0] && t.tHead && /referensi/i.test(t.tHead.textContent) && /Debit/.test(t.tHead.textContent)) { t.dataset.hp = 1; pasangKartu(t.tBodies[0]); } });
    gambarNav();
  }).observe(el('content'), { childList: true, subtree: true });

  hp.addEventListener('change', () => { if (!hp.matches && menu.open) menu.close(); window.renderCalendarGrid(); });
  gambarNav(); if (hp.matches && el('calendarDaysGrid')) kalenderHp();
})();
