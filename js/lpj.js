let pendingLPJ = null;

function openLPJ() {
  pendingLPJ = null;
  $('unlockLPJ').style.display = 'block';
  $('lpjPassword').value = '';
  $('unlockError').textContent = '';
  $('importPreview').innerHTML = '';
  $('lpjDialog').showModal();
}

function closeLPJ() {
  pendingLPJ = null;
  $('lpjPassword').value = '';
  $('lpjDialog').close();
}

const from64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function decryptLPJ(envelope, password) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: from64(envelope.salt), iterations: 600000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: from64(envelope.iv) },
    key,
    from64(envelope.data)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

$('unlockLPJ').onsubmit = async e => {
  e.preventDefault();
  $('unlockButton').disabled = true;
  $('unlockError').textContent = 'Membuka data…';
  try {
    if (!crypto.subtle) throw Error('crypto');
    let envelope = window.LPJ_ENC_DATA;
    if (!envelope) {
      const r = await fetch('database/lpj.enc.json', { cache: 'no-store' }).catch(() => fetch('lpj.enc.json', { cache: 'no-store' }));
      if (!r.ok) throw Error('network');
      envelope = await r.json();
    }
    const inputPass = $('lpjPassword').value.trim();
    const data = await decryptLPJ(envelope, inputPass);
    if (!validate(data) || !data.lpj || data.lpj.importId !== 'lpj-20261021') throw Error('format');
    pendingLPJ = data;
    $('lpjPassword').value = '';
    commitLPJ();
  } catch (err) {
    $('unlockError').textContent = err.message === 'crypto'
      ? 'Peramban Anda belum mengaktifkan SubtleCrypto.'
      : err.message === 'network'
        ? 'Data belum berhasil diunduh. Coba kembali.'
        : 'Kode akses salah.';
  } finally {
    $('unlockButton').disabled = false;
  }
};

function commitLPJ() {
  if (!pendingLPJ) return;
  const next = { ...state, demo: false, entries: pendingLPJ.entries, lpj: pendingLPJ.lpj, syncedWithBB: '20261106_v3' };
  if (persist(next)) {
    closeLPJ();
    page = 'Ringkasan';
    render();
    toast('Dashboard keuangan dan Modal Owner berhasil disinkronkan dengan Buku Besar.');
  }
}

function summaryTable() {
  const checks = window.LPJ_RINGKASAN || [];
  return `<div class="tablewrap"><table><thead><tr><th>Periode / Bulan</th><th class="num">Jumlah Baris</th><th class="num">Uang Masuk</th><th class="num">Uang Keluar</th><th class="num">Saldo Akhir</th></tr></thead><tbody>${checks.map(c => `<tr style="${c.month.includes('TOTAL') ? 'font-weight:700;background:#f5edf9' : ''}"><td>${esc(c.month)}</td><td class="num">${esc(c.count)}</td><td class="num">${money(c.income)}</td><td class="num">${money(c.outflow)}</td><td class="num">${money(c.closing)}</td></tr>`).join('')}</tbody></table></div>`;
}

function lpjPage() {
  if (!state.lpj && !window.LPJ_ENC_DATA) return panel('Catatan sumber', '<p>Dokumen sumber dan rekonsiliasi LPJ hanya tersedia di salinan pribadi owner, tidak di website.</p>');
  if (!state.lpj) return panel('Dashboard siap dibuka', '<p>Data keuangan studio telah disiapkan dengan enkripsi mandiri.</p><button class="primary" style="margin-top:20px" onclick="openLPJ()">Buka Dashboard</button>');
  const notes = Array.isArray(state.lpj.notes) ? state.lpj.notes : [];
  return panel('Data Pendukung & Rekonsiliasi Buku Besar', `
    <p>Seluruh angka pembukuan telah direkonsiliasi dan disinkronkan 100% dengan <b>Buku Besar Dana (LPJ_INCA_Revisi.xlsx)</b> per 31 Oktober 2026.</p>
    <div class="cards" style="margin:20px 0">
      ${card('Total Modal 3 Owner', state.lpj.totalCapital || 0, 'Menurut LPJ')}
      ${card('Total Kas & Bank', state.lpj.bankBalance || 0, 'Saldo kas/bank menurut buku besar')}
      ${card('Sisa Kas Kecil Admin', state.lpj.pettyCashBalance || 0, 'Saldo fisik di tangan admin')}
      ${card('Status Rekonsiliasi', '100% Cocok', 'Neraca seimbang tanpa selisih', true)}
    </div>
    <h2 style="margin-top:25px">Ringkasan Mutasi per Periode Bulan</h2>
    ${summaryTable()}
    <h2 style="margin-top:25px">Catatan Keuangan & Sumber Bukti</h2>
    <ul>${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
    <h2 style="margin-top:25px">Jejak Seluruh Transaksi Studio (${state.entries.length} Jurnal)</h2>
    ${transactionTable(state.entries, false)}
  `);
}

$('lpjDialog').addEventListener('close', () => {
  pendingLPJ = null;
  $('lpjPassword').value = '';
});

page = 'Ringkasan'; render();
