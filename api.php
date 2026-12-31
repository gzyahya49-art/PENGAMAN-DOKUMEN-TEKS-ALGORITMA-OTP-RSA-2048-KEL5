<?php
require 'config.php';
header('Content-Type: application/json');

function keluar($data, int $kode = 200): void {
    http_response_code($kode);
    echo json_encode($data);
    exit;
}

try {
    $aksi = $_GET['aksi'] ?? '';
    $masuk = [];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (($_SERVER['HTTP_X_APLIKASI'] ?? '') !== 'hibrida') keluar(['galat' => 'Permintaan ditolak'], 403);
        $masuk = json_decode(file_get_contents('php://input'), true) ?: [];
    }
    $pdo = db();

    if ($aksi === 'simpan_paket') {
        $nama = substr(basename($masuk['nama'] ?? ''), 0, 200);
        $ukuran = (int)($masuk['ukuran'] ?? 0);
        $paket = base64_decode($masuk['paket'] ?? '', true);
        if ($nama === '' || $ukuran < 1 || $ukuran > MAKS_BYTE || !$paket) keluar(['galat' => 'Data paket tidak valid'], 400);
        $q = $pdo->prepare('INSERT INTO paket (nama_berkas, ukuran, paket, sidik) VALUES (?,?,?,?)');
        $q->execute([$nama, $ukuran, $paket, hash('sha256', $paket)]);
        keluar(['id' => (int)$pdo->lastInsertId()]);
    }
    if ($aksi === 'daftar_paket') {
        keluar($pdo->query('SELECT id, nama_berkas, ukuran, LENGTH(paket) AS ukuran_paket, dibuat, dibuka FROM paket ORDER BY id DESC LIMIT 100')->fetchAll());
    }
    if ($aksi === 'tandai_dibuka') {
        $q = $pdo->prepare('UPDATE paket SET dibuka = NOW() WHERE sidik = ?');
        $q->execute([(string)($masuk['sidik'] ?? '')]);
        keluar(['ok' => true]);
    }
    if ($aksi === 'hapus_paket') {
        $pdo->prepare('DELETE FROM paket WHERE id = ?')->execute([(int)($masuk['id'] ?? 0)]);
        keluar(['ok' => true]);
    }
    if ($aksi === 'simpan_uji') {
        $q = $pdo->prepare('INSERT INTO hasil_uji (jenis, data, peramban) VALUES (?,?,?)');
        $q->execute([substr($masuk['jenis'] ?? '', 0, 20), json_encode($masuk['data'] ?? []), substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 300)]);
        keluar(['ok' => true]);
    }
    if ($aksi === 'daftar_uji') {
        keluar($pdo->query('SELECT * FROM hasil_uji ORDER BY id DESC LIMIT 100')->fetchAll());
    }
    keluar(['galat' => 'Aksi tidak dikenal'], 404);
} catch (PDOException $e) {
    keluar(['galat' => 'Database bermasalah. Cek MySQL aktif dan database.sql sudah diimpor.'], 500);
}
