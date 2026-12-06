# Kalender Kita

Dashboard penjadwalan proyek dengan analisis jalur kritis (CPM). Frontend React + Vite, backend PHP native + MySQL.

## Prasyarat

- Node.js
- Laragon (MySQL dan PHP 8.x). Perintah `php` harus bisa dipakai di terminal: pakai Terminal Laragon, atau aktifkan Menu Laragon → Tools → Path → Add Laragon to Path.

## Setup pertama kali

1. Install dependensi:
   ```bash
   npm install
   ```
2. Buka Laragon, klik **Start All**.
3. Impor database: buka phpMyAdmin (`http://localhost/phpmyadmin`, user `root`, password kosong), buka tab **SQL** (jangan pilih database dulu), tempel seluruh isi `backend/kalender_kita.sql`, lalu klik **Go**.
4. Kalau password MySQL kamu tidak kosong, salin `backend/config/db.local.example.php` menjadi `backend/config/db.local.php` lalu isi `pass`. File itu tidak ikut Git.

## Menjalankan

```bash
npm start
```

Perintah ini menjalankan API PHP (`127.0.0.1:8000`) dan Vite sekaligus. Buka `http://localhost:5173`.

Alternatifnya, jalankan di dua terminal: `npm run api` dan `npm run dev`.

## Struktur

- `src/` : frontend React (`main.jsx`, `cpm.js`, `api.js`)
- `backend/api/` : endpoint PHP (`projects.php`, `activities.php`)
- `backend/config/` : koneksi database
- `backend/kalender_kita.sql` : skema dan data awal

## Catatan

- Data project dan aktivitas disimpan di MySQL. Hanya preferensi tampilan (project aktif, sidebar) yang di `localStorage`.
- `npm test` memeriksa perhitungan CPM.
- Kalau ada perubahan struktur tabel, tambahkan sebagai file SQL baru di `backend/` dan kabari tim untuk mengimpornya.
