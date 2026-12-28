'use strict';
/* Halaman booking member INCA. kirim(aksi, data, token) mengembalikan Promise jawaban server. */
window.pasangBooking = function (akar, { kirim, waAdmin = '', logo = 'assets/logo.png' }) {
  const KUNCI = 'INCA_MEMBER_SESI';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], PANJANG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tgl = t => new Date(t + 'T00:00:00Z'), lengkap = t => `${PANJANG[tgl(t).getUTCDay()]}, ${tgl(t).getUTCDate()} ${BULAN[tgl(t).getUTCMonth()]}`;
  let token = sessionStorage.getItem(KUNCI) || '', D = null, tab = 'kelas', hari = '', sibuk = false, jamKabar;
  const q = s => akar.querySelector(s);
  akar.classList.add('bk');

  async function minta(aksi, data) {
    try { return await kirim(aksi, data || {}, token); } catch (e) { return { status: 'error', code: 0, message: 'Tidak ada sambungan internet. Coba lagi.' }; }
  }
  function kabar(p) { const k = q('.kabar'); if (!k) return; k.textContent = p || ''; clearTimeout(jamKabar); jamKabar = setTimeout(() => { k.textContent = ''; }, 5000); }
  function simpanSesi(t) { token = t; if (t) sessionStorage.setItem(KUNCI, t); else sessionStorage.removeItem(KUNCI); }

  function layarMasuk(aktivasi, pesan) {
    akar.innerHTML = `<main class="isi masuk"><img src="${esc(logo)}" alt="INCA Pilates">
      <div><h1>${aktivasi ? 'Aktifkan akun' : 'Booking kelas'}</h1><p class="redup">${aktivasi ? 'Masukkan kode yang dikirim admin lewat WhatsApp, lalu buat kata sandi Anda sendiri.' : 'Masuk dengan nomor WhatsApp yang terdaftar di studio.'}</p></div>
      <form novalidate><label>Nomor WhatsApp<input name="nomor" type="tel" inputmode="tel" autocomplete="username" placeholder="08..."></label>
      ${aktivasi ? '<label>Kode dari admin<input name="kode" autocomplete="one-time-code" autocapitalize="characters" maxlength="12"></label>' : ''}
      <label>${aktivasi ? 'Kata sandi baru (minimal 8 karakter)' : 'Kata sandi'}<input name="sandi" type="password" autocomplete="${aktivasi ? 'new-password' : 'current-password'}"></label>
      ${aktivasi ? '<label>Ulangi kata sandi<input name="ulang" type="password" autocomplete="new-password"></label>' : ''}
      <p class="salah" role="alert">${esc(pesan)}</p><button class="utama">${aktivasi ? 'Aktifkan dan masuk' : 'Masuk'}</button></form>
      <button class="teks" data-pindah>${aktivasi ? 'Sudah punya kata sandi? Masuk' : 'Baru pertama kali, atau lupa kata sandi?'}</button></main>`;
    q('[data-pindah]').onclick = () => layarMasuk(!aktivasi);
    q('form').onsubmit = async e => {
      e.preventDefault(); if (sibuk) return;
      const f = e.target, isi = Object.fromEntries(new FormData(f)), salah = q('.salah'), tombol = f.querySelector('.utama');
      if (aktivasi && isi.sandi !== isi.ulang) { salah.textContent = 'Kedua kata sandi tidak sama.'; return; }
      delete isi.ulang; sibuk = tombol.disabled = true; salah.textContent = '';
      const r = await minta(aktivasi ? 'memberAktivasi' : 'memberLogin', isi); sibuk = tombol.disabled = false;
      if (r.status !== 'success') { salah.textContent = r.message; return; }
      simpanSesi(r.token); muat();
    };
  }

  function terima(r) {
    if (r.code === 401) { simpanSesi(''); D = null; layarMasuk(false, r.message); return false; }
    if (r.status === 'success') { D = r; return true; }
    return false;
  }
  async function muat() {
    if (!D) akar.innerHTML = '<main class="isi"><p class="kosong-pesan" role="status">Memuat jadwal...</p></main>';
    const r = await minta('memberBeranda');
    if (terima(r)) return gambar();
    if (r.code === 401) return;
    if (D) return kabar(r.message);
    akar.innerHTML = `<main class="isi"><p class="kosong-pesan">${esc(r.message)}</p><button class="utama">Coba lagi</button></main>`; q('button').onclick = muat;
  }
  async function kerjakan(aksi, data, tombol) {
    if (sibuk) return; sibuk = true; if (tombol) { tombol.disabled = true; tombol.textContent = 'Sebentar...'; }
    const r = await minta(aksi, data); sibuk = false; q('dialog')?.close();
    if (r.code === 401) return terima(r);
    if (terima(r)) { if (aksi === 'memberBook') tab = 'saya'; gambar(); kabar(r.message); } else { await muat(); kabar(r.message); }
  }

  const TANDA = { penuh: 'Penuh', tutup: 'Ditutup', paket: 'Tidak bisa', terdaftar: 'Terdaftar', menunggu: 'Dibatalkan' };
  function barisKelas(k, i) {
    const kanan = k.kode === 'bisa' ? `<button class="utama" data-book="${i}">Booking</button>` : `<span class="tanda ${k.kode === 'terdaftar' ? 'ya' : ''}">${TANDA[k.kode]}</span>`;
    const ket = k.kode === 'bisa' ? `Sisa ${k.sisa} dari ${k.kuota} tempat` : k.kode === 'penuh' || k.kode === 'terdaftar' ? '' : k.alasan;
    return `<li class="kelas"><time>${esc(k.jam)}</time><div><div class="nama">${esc(k.kelas)}</div><div class="redup">${esc(k.coach)}</div></div>${kanan}${ket ? `<div class="ket">${esc(ket)}</div>` : ''}</li>`;
  }
  function barisSaya(s, i) {
    const kanan = s.asal === 'online' ? `<button class="bahaya" data-batal="${i}">Batalkan</button>` : `<span class="tanda ${s.asal === 'menunggu' ? 'awas' : 'ya'}">${s.asal === 'menunggu' ? 'Dibatalkan' : 'Terdaftar'}</span>`;
    const ket = s.asal === 'admin' ? 'Didaftarkan oleh admin. Untuk membatalkan, hubungi admin.' : s.asal === 'menunggu' ? 'Menunggu dicatat admin.' : '';
    return `<li class="kelas"><time>${esc(s.jam)}</time><div><div class="nama">${esc(s.kelas)}</div><div class="redup">${esc(lengkap(s.tgl))}<br>${esc(s.coach)}</div></div>${kanan}${ket ? `<div class="ket">${ket}</div>` : ''}</li>`;
  }

  function gambar() {
    const tanggal = [...new Set(D.kelas.map(k => k.tgl))]; if (!tanggal.includes(hari)) hari = tanggal[0] || '';
    const daftar = D.kelas.filter(k => k.tgl === hari), geser = q('.hari')?.scrollLeft || 0;
    const paket = D.paket.length ? D.paket.map(p => `<div class="paket"><div>Paket ${esc(p.nama)}<small>${p.berlaku ? 'Berlaku sampai ' + esc(lengkap(p.berlaku)) : 'Masa berlaku belum dimulai'}</small></div><div><b>${p.tersedia}</b><small>sesi tersedia</small></div></div>`).join('')
      : '<div class="paket kosong"><div>Anda belum punya paket aktif.<small>Hubungi admin untuk membeli paket.</small></div></div>';
    akar.innerHTML = `<main class="isi"><div class="kepala"><div><p class="redup">Halo,</p><h1>${esc(D.nama)}</h1></div><button class="teks" data-keluar>Keluar</button></div>${paket}
      ${waAdmin ? `<a class="redup" href="https://wa.me/${esc(waAdmin)}" target="_blank" rel="noopener">Hubungi admin lewat WhatsApp</a>` : ''}
      <div class="tab" role="tablist"><button role="tab" aria-selected="${tab === 'kelas'}" data-tab="kelas">Pilih kelas</button><button role="tab" aria-selected="${tab === 'saya'}" data-tab="saya">Kelas saya (${D.saya.filter(s => s.asal !== 'menunggu').length})</button></div>
      ${tab === 'kelas' ? `<div class="hari" role="group" aria-label="Pilih tanggal">${tanggal.map(t => `<button data-hari="${t}" aria-pressed="${t === hari}" aria-label="${lengkap(t)}"><small>${HARI[tgl(t).getUTCDay()]}</small>${tgl(t).getUTCDate()}</button>`).join('')}</div>
        ${hari ? `<h2>${lengkap(hari)}</h2><ul class="daftar">${daftar.map(k => barisKelas(k, D.kelas.indexOf(k))).join('')}</ul>` : '<p class="kosong-pesan">Belum ada kelas yang dibuka minggu ini.</p>'}`
      : D.saya.length ? `<ul class="daftar">${D.saya.map(barisSaya).join('')}</ul><p class="redup">Batal minimal ${D.aturan.batalJam} jam sebelum kelas supaya sesi kembali.</p>` : '<p class="kosong-pesan">Anda belum punya kelas mendatang.</p>'}
      <div class="kabar" role="status"></div></main><dialog></dialog>`;
    if (q('.hari')) q('.hari').scrollLeft = geser;
    q('[data-keluar]').onclick = async () => { await minta('memberLogout'); simpanSesi(''); D = null; tab = 'kelas'; layarMasuk(false); };
    akar.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { tab = b.dataset.tab; gambar(); }; });
    akar.querySelectorAll('[data-hari]').forEach(b => { b.onclick = () => { hari = b.dataset.hari; gambar(); q(`[data-hari="${hari}"]`).focus(); }; });
    akar.querySelectorAll('[data-book]').forEach(b => { b.onclick = () => tanyaBook(D.kelas[b.dataset.book]); });
    akar.querySelectorAll('[data-batal]').forEach(b => { b.onclick = () => tanyaBatal(D.saya[b.dataset.batal]); });
  }
  function dialog(judul, isi, ya, kelas, jalan, tidak) {
    const d = q('dialog'); d.innerHTML = `<div class="rinci"><h2>${judul}</h2>${isi}<div class="aksi"><button class="${kelas}" data-ya>${ya}</button><button data-tidak>${tidak}</button></div></div>`;
    d.querySelector('[data-tidak]').onclick = () => d.close(); d.querySelector('[data-ya]').onclick = e => jalan(e.target); d.showModal();
  }
  const rincian = k => `<p><strong>${esc(k.kelas)}</strong> dengan ${esc(k.coach)}<br>${esc(lengkap(k.tgl))}, ${esc(k.jam)} WIB</p>`;
  function tanyaBook(k) {
    dialog('Booking kelas ini?', rincian(k) + `<p class="redup">Memakai 1 sesi dari paket ${esc(k.paket)}. ${k.batalGratis ? `Bisa dibatalkan sampai ${D.aturan.batalJam} jam sebelum kelas.` : `Kelas ini kurang dari ${D.aturan.batalJam} jam lagi, jadi sesi hangus kalau dibatalkan.`}</p>`,
      'Ya, booking', 'utama', t => kerjakan('memberBook', { idJadwal: k.id }, t), 'Kembali');
  }
  function tanyaBatal(s) {
    dialog('Batalkan booking?', rincian(s) + (s.batalGratis ? '<p class="redup">Sesi Anda akan kembali.</p>' : `<p class="salah">Kurang dari ${D.aturan.batalJam} jam sebelum kelas. 1 sesi Anda akan hangus.</p>`),
      s.batalGratis ? 'Ya, batalkan' : 'Batalkan, sesi hangus', 'bahaya', t => kerjakan('memberBatal', { idBooking: s.id, setujuHangus: !s.batalGratis }, t), 'Tidak jadi');
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && token && D && !sibuk && !q('dialog')?.open) muat(); });
  if (token) muat(); else layarMasuk(false);
  return { segarkan: () => { if (token && D && !q('dialog')?.open) muat(); } };
};
