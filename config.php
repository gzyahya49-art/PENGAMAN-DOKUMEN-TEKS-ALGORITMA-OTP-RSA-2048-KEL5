<?php
// Pengaturan bawaan XAMPP: user root tanpa kata sandi
function db(): PDO {
    return new PDO('mysql:host=127.0.0.1;dbname=db_hibrida;charset=utf8mb4', 'root', '', [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}
const MAKS_BYTE = 102400; // batas ukuran dokumen (100 KB)
