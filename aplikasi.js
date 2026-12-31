const $ = id => document.getElementById(id);

async function api(aksi, isi, query = '') {
  const r = await fetch('api.php?aksi=' + aksi + query, isi ? { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Aplikasi': 'hibrida' }, body: JSON.stringify(isi) } : {});
  const d = await r.json();
  if (!r.ok) throw new Error(d.galat);
  return d;
}
function keB64(a) { let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }
const dariB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function unduh(isi, nama) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([isi])); a.download = nama; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let kunci, paketKini, hasilKini, namaKini;
const pesan = (id, t, galat) => { $(id).textContent = t; $(id).classList.toggle('galat', !!galat); };
const hex = (a, n = 48) => [...a.subarray(0, n)].map(x => x.toString(16).padStart(2, '0')).join(' ') + (a.length > n ? ` ... (${a.length} byte)` : '');
const sidik = async d => [...await sha256(d)].map(x => x.toString(16).padStart(2, '0')).join('');
const pem = (buf, jenis) => `-----BEGIN ${jenis} KEY-----\n${keB64(new Uint8Array(buf)).match(/.{1,64}/g).join('\n')}\n-----END ${jenis} KEY-----`;

function sel(tag, teks, kelas) { const e = document.createElement(tag); e.textContent = teks; if (kelas) e.className = kelas; return e; }
function tabel(id, baris) {
  $(id).replaceChildren(...baris.map((b, i) => { const tr = document.createElement('tr'); tr.append(...b.map(v => sel(i ? 'td' : 'th', v))); return tr; }));
}
function aksi(id, kotak, fn) {
  $(id).onclick = async () => {
    const aktif = [...document.querySelectorAll('button:not(:disabled)')];
    aktif.forEach(b => b.disabled = true);
    try { pesan(kotak, 'Memproses...'); await fn(); } catch (e) { pesan(kotak, e.message, true); }
    aktif.forEach(b => b.disabled = false);
    muatDaftar().catch(e => pesan('p5', e.message, true));
  };
}
// Area unggah: klik atau seret berkas
document.querySelectorAll('.unggah').forEach(area => {
  const input = area.querySelector('input'), nama = area.querySelector('span'), awal = nama.textContent;
  input.onchange = () => { const f = input.files[0]; nama.textContent = f ? `${f.name} (${f.size} byte)` : awal; area.classList.toggle('terisi', !!f); };
  area.ondragover = e => { e.preventDefault(); area.classList.add('seret'); };
  area.ondragleave = () => area.classList.remove('seret');
  area.ondrop = e => { e.preventDefault(); area.classList.remove('seret'); input.files = e.dataTransfer.files; input.onchange(); };
});
const wajib = (id, t) => { const f = $(id).files[0]; if (!f) throw new Error(t); return f; };

async function muatDaftar() {
  const d = await api('daftar_paket');
  $('riwayat').replaceChildren(...[['Nama berkas', 'Ukuran', 'Paket', 'Dikunci', 'Dibuka', 'Status', ''], ...d].map((x, i) => {
    const tr = document.createElement('tr');
    if (!i) { tr.append(...x.map(v => sel('th', v))); return tr; }
    const status = document.createElement('td'), hapus = sel('button', 'Hapus', 'kecil'), td = document.createElement('td');
    status.append(sel('span', x.dibuka ? 'Sudah dibuka' : 'Terkunci', x.dibuka ? 'label buka' : 'label'));
    hapus.onclick = async () => {
      if (hapus.textContent === 'Hapus') { hapus.textContent = 'Yakin hapus?'; return; }
      await api('hapus_paket', { id: x.id }); muatDaftar();
    };
    td.append(hapus);
    tr.append(...[x.nama_berkas, x.ukuran + ' B', x.ukuran_paket + ' B', x.dibuat, x.dibuka || '-'].map(v => sel('td', v)), status, td);
    return tr;
  }));
}

aksi('bBuat', 'p1', async () => {
  kunci = await buatPasanganKunci();
  $('kPub').textContent = pem(await crypto.subtle.exportKey('spki', kunci.publicKey), 'PUBLIC');
  $('kPriv').textContent = pem(await crypto.subtle.exportKey('pkcs8', kunci.privateKey), 'PRIVATE');
  $('lihatKunci').hidden = $('bSimpanKunci').hidden = $('bSimpanPublik').hidden = false;
  pesan('p1', 'Kunci RSA-2048 siap. Unduh kunci publik dan kunci privat.');
});
$('bSimpanKunci').onclick = async () => unduh(JSON.stringify(await crypto.subtle.exportKey('jwk', kunci.privateKey)), 'kunci_privat.json');

$('bSimpanPublik').onclick = async () => unduh(JSON.stringify(await crypto.subtle.exportKey('jwk', kunci.publicKey)), 'kunci_publik.json');
async function muatKunci(id, guna, pesanKosong) {
  const teks = await wajib(id, pesanKosong).text();
  try {
    const jwk = JSON.parse(teks);
    if (guna === 'encrypt' && jwk.d) throw 0; // kunci privat tidak boleh dipakai di sini
    return await crypto.subtle.importKey('jwk', jwk, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, [guna]);
  } catch { throw new Error(`Berkas ${guna === 'encrypt' ? 'kunci publik' : 'kunci privat'} tidak valid.`); }
}

aksi('bEnk', 'p2', async () => {
  $('d2').hidden = true;
  const f = wajib('fDok', 'Unggah berkas .txt dulu.');
  validasiBerkas(f.name, f.size, MAKS);
  const publik = await muatKunci('fPub', 'encrypt', 'Unggah kunci_publik.json dulu.');
  const p = new Uint8Array(await f.arrayBuffer()), pad = [];
  const t = performance.now();
  paketKini = await enkripsi(p, publik, pad);
  const ms = performance.now() - t;
  await api('simpan_paket', { nama: f.name, ukuran: p.length, paket: keB64(paketKini) });
  namaKini = f.name;
  unduh(paketKini, namaKini + '.otph');
  $('kPad').textContent = hex(pad[0]); pad[0].fill(0);
  $('kRsa').textContent = hex(paketKini.subarray(AWALAN + RSA, AWALAN + RSA * (Math.ceil(p.length / BLOK) + 1)));
  $('kC').textContent = hex(paketKini.subarray(AWALAN + RSA * (Math.ceil(p.length / BLOK) + 1)));
  $('d2').hidden = false;
  pesan('p2', `Terkunci dalam ${ms.toFixed(2)} ms. Berkas ${namaKini}.otph sudah diunduh.`);
});
$('bUlangUnduh').onclick = () => unduh(paketKini, namaKini + '.otph');

aksi('bDek', 'p3', async () => {
  $('d3').hidden = true;
  const paket = new Uint8Array(await wajib('fPaket', 'Unggah berkas .otph dulu.').arrayBuffer());
  const privat = await muatKunci('fPriv', 'decrypt', 'Unggah kunci_privat.json dulu.');
  const pad = [], t = performance.now();
  const p = await dekripsi(paket, privat, pad);
  const ms = performance.now() - t;
  await api('tandai_dibuka', { sidik: await sidik(paket) });
  hasilKini = p; namaKini = $('fPaket').files[0].name.replace(/\.otph$/i, '');
  $('kPad2').textContent = hex(pad[0]); pad[0].fill(0);
  $('isi').textContent = new TextDecoder().decode(p.subarray(0, 1500));
  $('d3').hidden = false;
  pesan('p3', `${namaKini} terbuka dalam ${ms.toFixed(2)} ms, hash cocok.`);
});
$('bSimpanHasil').onclick = () => unduh(hasilKini, 'hasil_' + namaKini);

async function ujiSkenario() {
  const k = await buatPasanganKunci(), lain = await buatPasanganKunci();
  const p = new TextEncoder().encode('Contoh dokumen uji. '.repeat(50));
  const paket = await enkripsi(p, k.publicKey);
  const ditolak = async fn => { try { await fn(); return false; } catch { return true; } };
  const rusak = paket.slice(); rusak[rusak.length - 1] ^= 1;
  const hasil = [
    ['Enkripsi berkas .txt', 'Paket terbentuk', paket.length > p.length],
    ['Dekripsi dengan kunci privat benar', 'Dokumen identik', sama(await dekripsi(paket, k.privateKey), p)],
    ['Dekripsi dengan kunci privat salah', 'Ditolak', await ditolak(() => dekripsi(paket, lain.privateKey))],
    ['C diubah satu byte', 'Ditolak', await ditolak(() => dekripsi(rusak, k.privateKey))],
    ['Berkas bukan .txt atau kosong', 'Pesan galat', await ditolak(() => validasiBerkas('a.pdf', 10, MAKS)) && await ditolak(() => validasiBerkas('a.txt', 0, MAKS))],
  ].map(([s, h, ok], i) => [i + 1, s, h, ok ? 'Sesuai' : 'Tidak sesuai']);
  await api('simpan_uji', { jenis: 'blackbox', data: hasil });
  tabel('t1', [['No', 'Skenario', 'Hasil yang diharapkan', 'Hasil uji'], ...hasil]);
  $('h1').hidden = false;
}
async function ujiPerforma() {
  const n = Math.min(100, Math.max(2, parseInt($('ulang').value) || 30));
  const k = await buatPasanganKunci(), semuaKunci = [], hasil = [];
  for (const kb of [1, 10, 100]) {
    const p = bangkitkanKunci(kb * 1024).map(x => 32 + x % 95); // teks ASCII acak
    await dekripsi(await enkripsi(p, k.publicKey), k.privateKey); // pemanasan, tidak dihitung
    const enk = [], dek = []; let cocok = 0, ukuran = 0;
    for (let i = 0; i < n; i++) {
      pesan('p4', `Menguji ${kb} KB, ulangan ${i + 1} dari ${n}`);
      $('maju').value = ([1, 10, 100].indexOf(kb) * n + i + 1) / (3 * n);
      let t = performance.now();
      const paket = await enkripsi(p, k.publicKey, semuaKunci);
      enk.push(performance.now() - t);
      t = performance.now();
      const q = await dekripsi(paket, k.privateKey);
      dek.push(performance.now() - t);
      if (sama(p, q)) cocok++;
      ukuran = paket.length - AWALAN;
    }
    const f = a => `${rerata(a).toFixed(2)} ± ${simpangan(a).toFixed(2)}`;
    hasil.push([kb + ' KB', f(enk), f(dek), ukuran, (ukuran / p.length).toFixed(2), `${cocok}/${n}`]);
  }
  const e = entropi(semuaKunci);
  await api('simpan_uji', { jenis: 'performa', data: { ulang: n, hasil, entropi: e } });
  tabel('t2', [['Data', 'Enkripsi (ms)', 'Dekripsi (ms)', 'Paket (byte)', 'Rasio', 'Hash cocok'], ...hasil]);
  $('ringkas').textContent = `Entropi kunci: ${e.bit.toFixed(6)} bit per byte dari ${e.total} byte. Pengulangan: ${n}. Waktu ditulis sebagai rata-rata ± simpangan baku. Paket tidak termasuk awalan 8 byte. Peramban: ${navigator.userAgent}`;
  $('h2').hidden = false;
}
aksi('bUji', 'p4', async () => {
  $('h1').hidden = $('h2').hidden = true;
  $('maju').hidden = false; $('maju').value = 0;
  await ujiSkenario(); await ujiPerforma();
  pesan('p4', 'Pengujian selesai dan tersimpan di database.');
});
document.querySelectorAll('[data-salin]').forEach(b => b.onclick = async () => {
  await navigator.clipboard.writeText([...$(b.dataset.salin).rows].map(r => [...r.cells].map(c => c.textContent).join('\t')).join('\n'));
  pesan('p4', 'Tabel disalin. Tempel di Word.');
});
aksi('bCsv', 'p4', async () => {
  const d = await api('daftar_uji');
  const q = v => '"' + String(v).replaceAll('"', '""') + '"';
  unduh([['waktu', 'jenis', 'data', 'peramban'], ...d.map(x => [x.dibuat, x.jenis, x.data, x.peramban])]
    .map(b => b.map(q).join(',')).join('\r\n'), 'riwayat_uji.csv');
  pesan('p4', 'CSV diunduh.');
});
muatDaftar().catch(e => pesan('p5', e.message, true));
