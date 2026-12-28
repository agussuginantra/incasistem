'use strict';
/* Panel admin booking online. simulasiSalin hanya dipakai di halaman uji. */
window.pasangPanelAdmin = function (akar, { kirim, saatBerubah = () => {}, simulasiSalin = null, bolehKode = true, alamat = '' }) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const STATUS = { aktif: 'Aktif', batal: 'Batal', batal_telat: 'Batal, sesi hangus' }, AKUN = { aktif: 'Aktif', menunggu: 'Kode sudah dibuat', belum: 'Belum aktif' };
  akar.classList.add('bk'); let kode = null, salahKode = '', cari = '';
  async function minta(aksi, data) {
    try { return await kirim(aksi, data || {}); } catch (e) { return { status: 'error', message: 'Tidak ada sambungan ke server. Coba lagi.' }; }
  }
  const pesanWa = () => `Halo ${kode.nama}, ini kode aktivasi booking kelas INCA Pilates: ${kode.kode}\nBuka ${alamat || 'halaman booking'}, pilih "Baru pertama kali", lalu buat kata sandi sendiri. Kode berlaku sampai ${kode.berlaku} WIB. Jangan berikan kode ini ke orang lain.`;

  const barisBooking = b => `<tr><td>${esc(b.tgl)} ${esc(b.jam)}<br>${esc(b.kelas)}, ${esc(b.coach)}</td><td>${esc(b.nama)}<br><span class="redup">${esc(b.idMember)}, ${esc(b.tx)}</span></td><td>${STATUS[b.status] || esc(b.status)}</td>
    <td>${esc(b.tugas || (b.disalin ? 'Sudah tercatat.' : 'Tidak ada.'))}<br>${simulasiSalin && b.status === 'aktif' && !b.disalin ? `<button data-salin="${esc(b.id)}">Simulasikan sudah disalin</button>` : ''}${b.status === 'aktif' ? `<button class="bahaya" data-batal="${esc(b.id)}" data-tanya="Batalkan booking ${esc(b.nama)} tanggal ${esc(b.tgl)} jam ${esc(b.jam)}? Sesinya dikembalikan.">Batalkan</button>` : ''}${b.status === 'batal_telat' ? `<button data-batal="${esc(b.id)}" data-tanya="Kembalikan sesi ${esc(b.nama)} yang hangus?">Kembalikan sesi</button>` : ''}</td></tr>`;
  const barisMember = m => `<tr data-nama="${esc(m.nama.toLowerCase())}"><td>${esc(m.nama)}</td><td>${AKUN[m.akun]}</td><td><button data-kode="${esc(m.id)}" ${m.adaNomor ? '' : 'disabled title="Nomor WhatsApp kosong atau salah"'}>${m.akun === 'aktif' ? 'Buat kode baru' : 'Buat kode aktivasi'}</button></td></tr>`;

  async function muat(pesan) {
    if (!akar.innerHTML) akar.innerHTML = '<p class="kosong-pesan" role="status">Memuat booking...</p>';
    const r = await minta('adminBookingDaftar');
    if (r.status !== 'success') {
      akar.innerHTML = `<div class="kosong-pesan"><p class="salah" role="alert">${esc(r.message)}</p><button data-muat>Coba lagi</button></div>`;
      akar.querySelector('[data-muat]').onclick = () => muat(); return;
    }
    const kartuKode = kode ? `<div class="paket kosong"><div>Kode untuk ${esc(kode.nama)} (${esc(kode.nomor)})<div class="kode">${esc(kode.kode)}</div><small>Berlaku sampai ${esc(kode.berlaku)} WIB. Kirim hanya ke nomor WhatsApp member ini.</small></div><button data-pesan>Salin pesan</button></div>` : salahKode ? `<p class="salah" role="alert">${esc(salahKode)}</p>` : '';
    akar.innerHTML = `<div class="isi" style="max-width:none"><div class="kepala"><div><h1>Booking online</h1><p class="redup" role="status">${esc(pesan || 'Booking dari member dan yang perlu dicatat di spreadsheet manual.')}</p></div><button data-muat>Segarkan</button></div>
      ${r.booking.length ? `<div class="gulir"><table><thead><tr><th>Kelas</th><th>Member</th><th>Status</th><th>Yang perlu dilakukan</th></tr></thead><tbody>${r.booking.map(barisBooking).join('')}</tbody></table></div>` : '<p class="redup">Belum ada booking online.</p>'}
      ${bolehKode ? `<h2>Akun member dengan paket aktif</h2>${kartuKode}<input type="search" data-cari aria-label="Cari nama member" placeholder="Cari nama member" value="${esc(cari)}"><div class="gulir"><table><thead><tr><th>Member</th><th>Akun</th><th></th></tr></thead><tbody data-member>${r.member.map(barisMember).join('')}</tbody></table></div>` : ''}</div>`;
    const semua = (s, f) => akar.querySelectorAll(s).forEach(f);
    semua('[data-muat]', b => { b.onclick = () => { b.disabled = true; muat(); }; });
    semua('[data-salin]', b => { b.onclick = () => { simulasiSalin(b.dataset.salin); muat('Peserta sudah ada di ABSENSI KELAS (simulasi).'); saatBerubah(); }; });
    semua('[data-batal]', b => { b.onclick = async () => { if (!confirm(b.dataset.tanya)) return; b.disabled = true; const x = await minta('adminBookingBatal', { idBooking: b.dataset.batal }); muat(x.message); saatBerubah(); }; });
    semua('[data-kode]', b => { b.onclick = async () => { b.disabled = true; const x = await minta('adminBookingKode', { idMember: b.dataset.kode }); kode = x.status === 'success' ? x : null; salahKode = kode ? '' : x.message; muat(); }; });
    semua('[data-pesan]', b => { b.onclick = async () => { try { await navigator.clipboard.writeText(pesanWa()); b.textContent = 'Tersalin'; } catch (e) { b.textContent = 'Gagal menyalin'; } }; });
    semua('[data-cari]', i => { const saring = () => { cari = i.value; semua('[data-member] tr', t => { t.hidden = !t.dataset.nama.includes(cari.trim().toLowerCase()); }); }; i.oninput = saring; saring(); });
  }
  muat(); return { segarkan: () => muat() };
};

/* Tab "Booking Online" di Admin Studio. */
window.bukaBookingAdmin = function () {
  const wadah = document.getElementById('adminTabBooking');
  wadah.replaceChildren(document.createElement('div')); // mulai bersih, supaya kode milik sesi sebelumnya tidak tertinggal
  window.pasangPanelAdmin(wadah.firstChild, {
    kirim: (aksi, data) => window.GoogleSheetsSync.api(aksi, data),
    bolehKode: window.hasPermission('studio_members'),
    alamat: new URL('booking.html', location.href).href
  });
};
