<?php require 'config.php'; ?>
<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pengamanan Dokumen Teks: One-Time Pad + RSA-2048</title>
<style>
:root{--tinta:#13223a;--biru:#1d5cc0;--garis:#d7dfea;--dasar:#eef2f8;--hijau:#156a39;--merah:#a81f1f}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--dasar);color:var(--tinta);font:15px/1.5 "Segoe UI",system-ui,sans-serif}
header{background:var(--tinta);color:#fff;padding:22px 24px}h1{margin:0;font-size:24px}
main{max-width:1280px;margin:auto;padding:20px;display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(340px,1fr))}
.panel{background:#fff;border:1px solid var(--garis);border-radius:10px;padding:18px;min-width:0}
.lebar{grid-column:1/-1}h2{margin:0;font-size:18px}.petunjuk{margin:4px 0 12px;color:#526078}
button{font:inherit;font-weight:600;background:var(--biru);color:#fff;border:1px solid var(--biru);border-radius:6px;padding:9px 16px;margin:8px 6px 0 0;cursor:pointer}
button.kedua,button.kecil{background:#fff;color:var(--biru)}button.kecil{padding:3px 10px;margin:0;font-size:13px}
button:disabled{opacity:.45;cursor:not-allowed}:focus-visible,.unggah:focus-within{outline:3px solid #c98200;outline-offset:2px}
.unggah{position:relative;display:block;border:2px dashed #9fb2d1;border-radius:8px;background:#f7f9fd;padding:18px;text-align:center;margin-top:10px;cursor:pointer}
.unggah:hover,.unggah.seret{border-color:var(--biru);background:#e8f0fd}.unggah.terisi{border-style:solid;border-color:var(--hijau);background:#eef8f1}
.unggah input{position:absolute;opacity:0;width:1px;height:1px}.unggah b{display:block}.unggah span{color:#526078;font-size:13px;word-break:break-all}
input[type=text],input[type=number]{font:inherit;padding:8px;border:1px solid #9fb2d1;border-radius:6px}
#iOtp{width:100%;margin-top:4px;letter-spacing:6px;font-size:20px;text-align:center}
.otp{font-size:32px;font-weight:700;letter-spacing:8px;color:var(--biru)}
pre{white-space:pre-wrap;word-break:break-all;background:#f3f6fb;border:1px solid var(--garis);border-radius:6px;padding:8px;max-height:150px;overflow:auto;font-size:12px;margin:4px 0 8px}
.pesan{margin-top:10px;font-weight:600;color:var(--hijau)}.pesan.galat{color:var(--merah)}
.wadah{overflow-x:auto}table{border-collapse:collapse;width:100%;margin-top:8px;font-size:14px}
th,td{border-bottom:1px solid var(--garis);padding:8px;text-align:left}th{background:#f3f6fb}
.label{background:#fff0d6;color:#7a4d00;border-radius:12px;padding:2px 10px;font-size:13px;white-space:nowrap}.label.buka{background:#def3e5;color:var(--hijau)}
details.panel>summary{cursor:pointer;font-weight:700;font-size:18px}
progress{width:100%;margin-top:10px}
</style>
</head>
<body>
<header><h1>🔐 Pengamanan Dokumen Teks (One-Time Pad + RSA-2048) 💻📄</h1></header>
<main>
<section class="panel lebar"><h2>< Peran kriptografi hibrida ></h2>
<p class="petunjuk"><b>🔑 One-Time Pad (simetris): </b> mengunci dan membuka isi dokumen dengan kunci yang sama.<br>
<b>🔑 RSA-2048 (asimetris): </b> melindungi kunci One-Time Pad: <b>kunci publik</b> membungkusnya, <b>kunci privat</b> membukanya.</p></section>
<section class="panel"><h2>🔑 Pasangan kunci Publik & Privat RSA</h2>
<p class="petunjuk">Kunci publik dibagikan | kunci privat dirahasiakan.</p>
<button id="bBuat">Buat kunci</button><button id="bSimpanPublik" class="kedua" hidden>Unduh kunci publik</button><button id="bSimpanKunci" class="kedua" hidden>Unduh kunci privat</button>
<div class="pesan" id="p1" role="status"></div>
<div id="lihatKunci" hidden><p>Kunci publik (untuk enkripsi)</p><pre id="kPub"></pre>
<details><summary>Tampilkan kunci privat</summary><pre id="kPriv"></pre></details></div></section>

<section class="panel"><h2>🔒 Enkripsi dokumen</h2>
<p class="petunjuk">Dilakukan pengirim dengan kunci publik penerima.</p>
<label class="unggah"><input type="file" id="fDok" accept=".txt"><b>Unggah dokumen .txt</b><span>Klik atau seret berkas ke sini (maks. 100 KB)</span></label>
<label class="unggah"><input type="file" id="fPub" accept=".json"><b>Unggah kunci publik</b><span>kunci_publik.json</span></label>
<button id="bEnk">Enkripsi dan unduh .otph</button>
<div class="pesan" id="p2" role="status"></div>
<div id="d2" hidden><p><b>Kunci One-Time Pad</b> (simetris, acak, sepanjang dokumen)</p><pre id="kPad"></pre>
<p><b>Ciphertext</b> = dokumen XOR kunci One-Time Pad</p><pre id="kC"></pre>
<p><b>Kunci terbungkus RSA</b> = kunci One-Time Pad dikunci dengan kunci publik</p><pre id="kRsa"></pre>
<button id="bUlangUnduh" class="kedua">Unduh ulang .otph</button></div></section>

<section class="panel"><h2>🔓 Dekripsi dokumen</h2>
<p class="petunjuk">Dilakukan penerima dengan kunci privat.</p>
<label class="unggah"><input type="file" id="fPaket" accept=".otph"><b>Unggah berkas .txt.otph</b><span>Klik atau seret berkas ke sini</span></label>
<label class="unggah"><input type="file" id="fPriv" accept=".json"><b>Unggah kunci privat</b><span>kunci_privat.json</span></label>
<button id="bDek">Dekripsi dokumen</button>
<div class="pesan" id="p3" role="status"></div>
<div id="d3" hidden><p>Kunci One-Time Pad hasil buka RSA</p><pre id="kPad2"></pre><p>Isi dokumen</p><pre id="isi"></pre>
<button id="bSimpanHasil" class="kedua">Unduh dokumen</button></div></section>

<section class="panel lebar"><h2>📋 Riwayat dokumen</h2>
<p class="petunjuk">Berkas yang dikunci dan dibuka, tersimpan di database ✅</p>
<div class="wadah"><table id="riwayat"></table></div><div class="pesan" id="p5" role="status"></div></section>

<details class="panel lebar"><summary>🔬 Pengujian Tabel Pengamanan</summary>
<p class="petunjuk">⏱️ Menjalankan uji black-box dan performa untuk 1, 10, dan 100 KB. Jangan tutup halaman.</p>
<label>🔄 Pengulangan <input type="number" id="ulang" value="30" min="2" max="100"></label>
<button id="bUji">▶ Mulai pengujian</button><button id="bCsv" class="kedua">📌 Unduh riwayat uji (CSV)</button>
<progress id="maju" value="0" max="1" hidden></progress><div class="pesan" id="p4" role="status"></div>
<div id="h1" hidden><h2>🧪 Pengujian black-box</h2><div class="wadah"><table id="t1"></table></div><button class="kedua" data-salin="t1">Salin tabel</button></div>
<div id="h2" hidden><h2>📊 Hasil pengukuran</h2><div class="wadah"><table id="t2"></table></div><button class="kedua" data-salin="t2">Salin tabel</button><p id="ringkas"></p></div></details>
</main>
<script>const MAKS = <?= (int)MAKS_BYTE ?>;</script>
<script src="kripto.js?v=4"></script>
<script src="aplikasi.js?v=4"></script>
</body>
</html>
