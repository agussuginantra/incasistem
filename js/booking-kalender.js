/* Booking online di kalender admin.
   Hanya tampilan: kelas dan peserta online TIDAK dimasukkan ke appState, supaya tidak ikut tersimpan atau terkirim ke database. */
(function () {
  'use strict';
  let data = { kelas: [], booking: [] }, terakhir = 0, sedang = false;
  const kecil = v => String(v || '').trim().toLowerCase();
  const slot = (tgl, jam) => tgl + ' ' + jam;
  const slotSesi = s => slot(parseDateToISO(s.date), (s.startTime || '').slice(0, 5));
  const batal = a => a.checkInStatus === 'cancelled' || a.status === 'cancelled' || a.attendanceStatus === 'Dibatalkan';
  const idKelas = k => 'online-' + [k.tgl, k.jam, kecil(k.kelas)].join('-').replace(/[^\w-]/g, '-');

  /** Sesi kalender dan kelas booking yang sama: nama persis dulu, baru nama yang mirip ("Pilates Reformer"). */
  function pasangan(k, sesi, sekelas) {
    const n = kecil(k.kelas), persis = sesi.find(s => kecil(s.className) === n);
    return persis || sesi.find(s => { const c = kecil(s.className); return c && !sekelas.some(x => kecil(x.kelas) === c) && (c.includes(n) || n.includes(c)); });
  }

  function susun() {
    const sesi = {}, kelas = {}, sudahDicatat = new Set(), hasil = { kuota: new Map(), maya: [], peserta: {} };
    const masuk = (o, k, v) => { (o[k] = o[k] || []).push(v); };
    (appState.schedules || []).forEach(s => masuk(sesi, slotSesi(s), s));
    (appState.classAttendances || []).forEach(a => { if (!batal(a)) sudahDicatat.add(kecil(a.memberId) + ' ' + slot(parseDateToISO(a.date || a.classDate), (a.time || a.classTime || '').slice(0, 5))); });
    // Begitu presensinya sudah masuk dari spreadsheet, booking yang sama tidak dihitung lagi
    const booking = data.booking.filter(b => !sudahDicatat.has(kecil(b.idMember) + ' ' + slot(b.tgl, b.jam)));
    data.kelas.forEach(k => masuk(kelas, slot(k.tgl, k.jam), k));
    booking.forEach(b => {
      const s = slot(b.tgl, b.jam);
      if (!(kelas[s] || []).some(k => kecil(k.kelas) === kecil(b.kelas))) masuk(kelas, s, { tgl: b.tgl, jam: b.jam, kelas: b.kelas, coach: b.coach, kuota: 0, buka: false });
    });
    Object.keys(kelas).forEach(s => kelas[s].forEach(k => {
      const orang = booking.filter(b => slot(b.tgl, b.jam) === s && kecil(b.kelas) === kecil(k.kelas)), asli = pasangan(k, sesi[s] || [], kelas[s]);
      if (!asli && !k.buka && !orang.length) return; // kelas ditutup dan kosong
      const id = asli ? asli.id : idKelas(k);
      if (asli) { if (k.kuota) hasil.kuota.set(id, k.kuota); }
      else {
        const coach = kecil(k.coach) && (appState.coaches || []).find(c => kecil(c.name).includes(kecil(k.coach)) || kecil(k.coach).includes(kecil(c.name)));
        hasil.maya.push({ id, online: true, date: k.tgl, displayDate: k.tgl, startTime: k.jam, endTime: String((+k.jam.slice(0, 2) + 1) % 24).padStart(2, '0') + k.jam.slice(2), className: k.kelas, category: k.kelas,
          coachId: coach ? coach.id : '', coachName: coach ? coach.name : k.coach || 'Coach belum diisi', room: 'Jadwal booking online', capacity: k.kuota || orang.length });
      }
      orang.forEach(b => masuk(hasil.peserta, id, { id: b.id, online: true, scheduleId: id, date: b.tgl, time: b.jam, className: k.kelas, memberId: b.idMember, memberName: b.nama, checkInStatus: 'booked' }));
    }));
    return hasil;
  }

  /** Jadwal untuk digambar: sesi di sistem ditambah kelas booking yang belum punya sesi. */
  window.jadwalTampil = function () {
    const h = susun();
    return (appState.schedules || []).map(s => (h.kuota.has(s.id) ? { ...s, capacity: h.kuota.get(s.id) } : s)).concat(h.maya);
  };
  /** Peserta untuk digambar di satu sesi: presensi yang sudah dicatat ditambah booking online sesi itu. */
  let ingatan = null;
  window.presensiTampil = function (s) {
    if (!ingatan) { ingatan = susun().peserta; queueMicrotask(() => { ingatan = null; }); } // sekali hitung untuk satu kali gambar
    return (s.online ? [] : appState.classAttendances || []).concat(ingatan[s.id] || []);
  };
  window.tandaOnline = a => (a.online ? ' (Online)' : '');

  async function muat(jeda) {
    if (sedang || Date.now() - terakhir < jeda || !window.currentAuthUser || !window.getAuthToken()) return;
    if (!window.hasPermission('studio_dashboard') && !window.hasPermission('studio_checkin')) return;
    sedang = true; terakhir = Date.now();
    try {
      const r = await window.GoogleSheetsSync.api('adminBookingKalender');
      if (r.status !== 'success') { terakhir = 0; console.warn('Booking online untuk kalender belum termuat:', r.message); return; }
      const baru = { kelas: r.kelas, booking: r.booking };
      if (JSON.stringify(baru) === JSON.stringify(data)) return;
      data = baru; ingatan = null;
      if (appState.adminActiveTab === 'dashboard') {
        window.renderCalendarGrid();
        if (document.getElementById('schedulesTableBody')?.getClientRects().length) window.renderSchedulesTable();
      }
    } catch (e) { terakhir = 0; console.warn('Booking online untuk kalender belum termuat:', e); }
    finally { sedang = false; }
  }
  // Disegarkan saat kalender dibuka dan setiap kali data sistem ditarik (sekitar 5 menit, berhenti kalau layar didiamkan)
  const pindah = window.switchAdminTab, tarik = window.handlePullAllFromCloud;
  window.switchAdminTab = function (tab) { const h = pindah.apply(this, arguments); if (appState.adminActiveTab === 'dashboard') muat(10000); return h; };
  window.handlePullAllFromCloud = async function () { try { return await tarik.apply(this, arguments); } finally { muat(10000); } };
})();
