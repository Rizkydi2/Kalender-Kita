# Kalender Kita

Dashboard penjadwalan proyek dengan analisis jalur kritis (CPM).
Frontend **React + Vite**, backend **PHP native + MySQL**.

## Fitur

- Ringkasan proyek: jumlah aktivitas, tanggal mulai dan selesai, serta jumlah aktivitas kritis.
- Jalur kritis dihitung otomatis dari durasi, dependensi, dan tanggal mulai tiap aktivitas, lengkap dengan bar jadwal per aktivitas.
- Tabel jadwal dengan pencarian berdasarkan ID, nama, penanggung jawab, atau prioritas.
- Tambah, ubah, dan hapus aktivitas. Aktivitas yang masih menjadi dependensi aktivitas lain tidak bisa dihapus.
- Beberapa project, sidebar yang bisa diciutkan, dan ekspor laporan lewat jendela cetak.
- Tombol **Gunakan data contoh** memuat 11 aktivitas demo.

## Cara menjalankan (untuk Windows + Laragon)

Ikuti langkah berurutan. Setiap langkah punya "hasil yang benar" supaya kamu tahu langkah itu berhasil sebelum lanjut.

### Langkah 0: Pastikan semua prasyarat terpasang

| Kebutuhan | Versi | Cara cek | Unduh |
|---|---|---|---|
| Laragon (berisi PHP dan MySQL) | PHP **8.1 atau lebih baru** | `php -v` | https://laragon.org/download/ |
| Node.js | **18 atau lebih baru** (disarankan LTS) | `node -v` | https://nodejs.org |
| Git (opsional) | apa saja | `git --version` | https://git-scm.com |

Semua perintah di bawah dijalankan lewat **Terminal Laragon**: buka Laragon, lalu klik tombol **Terminal**. Terminal ini sudah mengenal `php` dan `mysql`. Jangan pakai PowerShell untuk langkah impor database via terminal (lihat Langkah 3, Opsi B).

Cek di Terminal Laragon:

```bash
php -v
node -v
php -m | findstr pdo_mysql
```

Hasil yang benar: `php -v` menampilkan versi 8.1 atau lebih tinggi, `node -v` menampilkan v18 atau lebih tinggi, dan baris terakhir menampilkan `pdo_mysql`.

- Versi PHP terlalu lama? Di Laragon: **Menu → PHP → Version**, pilih 8.1 atau lebih baru.
- `pdo_mysql` tidak muncul? Di Laragon: **Menu → PHP → Extensions**, centang `pdo_mysql`.
- `node` tidak dikenali? Install Node.js dari nodejs.org, lalu **tutup dan buka ulang** Terminal Laragon.

### Langkah 1: Ambil project

**Opsi A: pakai Git**

```bash
git clone https://github.com/Rizkydi2/NAMA-REPO.git
cd NAMA-REPO
```

**Opsi B: tanpa Git**

1. Di halaman repo GitHub, klik tombol hijau **Code → Download ZIP**.
2. Ekstrak ZIP ke folder bebas (misalnya `Documents`).
3. Di Terminal Laragon, masuk ke folder hasil ekstrak, misalnya:
   ```bash
   cd C:\Users\NamaKamu\Documents\NAMA-REPO-main
   ```

Project **tidak perlu** ditaruh di `C:\laragon\www`. Taruh di folder mana saja.

Hasil yang benar: perintah `dir` menampilkan `package.json`, `backend`, dan `src`.

### Langkah 2: Install dependensi

```bash
npm install
```

Proses ini butuh internet dan bisa memakan beberapa menit. Hasil yang benar: selesai tanpa tulisan `ERR!` (peringatan `warn` atau `deprecated` boleh diabaikan), dan muncul folder `node_modules`.

### Langkah 3: Nyalakan MySQL dan impor database

1. Di jendela Laragon, klik **Start All**. Pastikan MySQL berstatus berjalan.
2. Impor file `backend/kalender_kita.sql` dengan salah satu opsi:

**Opsi A: lewat phpMyAdmin**

1. Buka `http://localhost/phpmyadmin` (user `root`, password dikosongkan).
2. Klik tab **SQL**. Jangan memilih database apa pun dulu.
3. Buka file `backend/kalender_kita.sql` dengan editor teks, salin **seluruh isinya**, tempel di kotak SQL, lalu klik **Go**.

Kalau phpMyAdmin tidak ada di Laragon-mu, pakai Opsi B.

**Opsi B: lewat Terminal Laragon**

Jalankan di folder project:

```bash
mysql -u root < backend/kalender_kita.sql
```

Perintah ini hanya jalan di Terminal Laragon (cmd). Di PowerShell tanda `<` tidak didukung.

Hasil yang benar: ada database `kalender_kita` dengan 3 tabel (`projects`, `activities`, `activity_deps`), dan tabel `projects` berisi 1 baris (Website Redesign).

Kalau password MySQL-mu **tidak kosong**, salin `backend/config/db.local.example.php` menjadi `backend/config/db.local.php`, lalu isi bagian `'pass'`. File itu tidak ikut Git.

### Langkah 4: Jalankan aplikasi

```bash
npm start
```

Perintah ini menjalankan dua hal sekaligus: API PHP di `127.0.0.1:8000` dan server Vite.

Hasil yang benar: di terminal muncul dua baris penting:

```
[API] ... Development Server (http://127.0.0.1:8000) started
[WEB]   Local:   http://localhost:5173/
```

Biarkan terminal ini tetap terbuka selama aplikasi dipakai.

### Langkah 5: Cek apakah berhasil

1. Buka `http://127.0.0.1:8000/api/projects.php` di browser. Harus tampil JSON yang diawali:
   `[{"id":"p1","name":"Website
