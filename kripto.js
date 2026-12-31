// Inti kriptografi: One-Time Pad + RSA-2048-OAEP (SHA-256)
const BLOK = 190, RSA = 256, AWALAN = 8; // awalan: "OTPH" + panjang dokumen (4 byte)
const OAEP = { name: 'RSA-OAEP' };

const buatPasanganKunci = () => crypto.subtle.generateKey(
  { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['encrypt', 'decrypt']);

function bangkitkanKunci(n) {
  const k = new Uint8Array(n);
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(k.subarray(i, i + 65536));
  return k;
}
const xor = (a, b) => a.map((x, i) => x ^ b[i]);
const sha256 = async d => new Uint8Array(await crypto.subtle.digest('SHA-256', d));
const sama = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

function validasiBerkas(nama, n, maks) {
  if (!/\.txt$/i.test(nama)) throw new Error('Berkas harus berekstensi .txt');
  if (n === 0) throw new Error('Berkas kosong');
  if (n > maks) throw new Error('Berkas melebihi ' + maks + ' byte');
}

// Susunan paket: awalan | RSA(hash) | RSA(blok kunci)... | ciphertext
// kunciKeluar (opsional) menampung salinan kunci, hanya untuk uji entropi
async function enkripsi(p, publik, kunciKeluar) {
  const k = bangkitkanKunci(p.length);
  const c = xor(p, k);
  const bagian = [await sha256(p)];
  for (let i = 0; i < k.length; i += BLOK) bagian.push(k.subarray(i, i + BLOK));
  const paket = new Uint8Array(AWALAN + RSA * bagian.length + c.length);
  paket.set([79, 84, 80, 72]);
  new DataView(paket.buffer).setUint32(4, p.length);
  let pos = AWALAN;
  for (const b of bagian) {
    paket.set(new Uint8Array(await crypto.subtle.encrypt(OAEP, publik, b)), pos);
    pos += RSA;
  }
  paket.set(c, pos);
  if (kunciKeluar) kunciKeluar.push(k.slice());
  k.fill(0);
  return paket;
}

async function dekripsi(paket, privat, kunciKeluar) {
  if (paket.length < AWALAN || String.fromCharCode(...paket.subarray(0, 4)) !== 'OTPH') throw new Error('Format paket tidak dikenal');
  const n = new DataView(paket.buffer, paket.byteOffset).getUint32(4);
  const jumlah = Math.ceil(n / BLOK) + 1;
  if (paket.length !== AWALAN + RSA * jumlah + n) throw new Error('Ukuran paket tidak sesuai');
  const buka = async i => {
    const awal = AWALAN + RSA * i;
    try { return new Uint8Array(await crypto.subtle.decrypt(OAEP, privat, paket.subarray(awal, awal + RSA))); }
    catch { throw new Error('Ditolak: kunci privat salah atau blok RSA rusak'); }
  };
  const hash = await buka(0);
  const k = new Uint8Array(n);
  for (let i = 1; i < jumlah; i++) k.set(await buka(i), (i - 1) * BLOK);
  const p = xor(paket.subarray(AWALAN + RSA * jumlah), k);
  if (kunciKeluar) kunciKeluar.push(k.slice());
  k.fill(0);
  if (!sama(await sha256(p), hash)) throw new Error('Ditolak: hash tidak cocok, data telah berubah');
  return p;
}

function entropi(daftar) {
  const f = new Array(256).fill(0); let total = 0;
  for (const a of daftar) for (const x of a) { f[x]++; total++; }
  return { bit: -f.reduce((s, v) => v ? s + (v / total) * Math.log2(v / total) : s, 0), total };
}
const rerata = a => a.reduce((s, x) => s + x, 0) / a.length;
const simpangan = a => a.length < 2 ? 0 : Math.sqrt(a.reduce((s, x) => s + (x - rerata(a)) ** 2, 0) / (a.length - 1));
