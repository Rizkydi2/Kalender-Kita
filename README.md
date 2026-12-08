# Kalender Kita — Project Schedule Manager

Aplikasi penjadwalan proyek. Frontend **React + Vite**, backend **PHP native + MySQL**.

## Komponen jadwal

Setiap project mencakup enam komponen utama:

1. Activities: daftar aktivitas proyek.
2. Activity Dependencies: aktivitas pendahulu yang menentukan kapan aktivitas dapat dimulai.
3. Estimated Duration: estimasi durasi aktivitas dalam hari.
4. Milestones: aktivitas yang ditandai sebagai pencapaian penting.
5. Start and Finish Dates: tanggal selesai dihitung dari tanggal mulai, durasi, dan dependensi.
6. Responsible Person/Resource: penanggung jawab aktivitas.

## Fitur pendukung

- Timeline / Gantt sederhana dengan skala hari, minggu, dan bulan.
- Dashboard ringkas: jumlah aktivitas, tanggal mulai/selesai proyek, jumlah milestone.
- Beberapa project, pencarian, filter milestone, dan edit aktivitas.
- Ekspor laporan, CSV, backup JSON, dan impor backup (dengan tombol Urungkan).
- Tema terang/gelap dan desain Liquid Glass.
- Data disimpan di **MySQL**. Tombol **Gunakan data contoh** memuat 11 aktivitas demo.

## Cara menjalankan (Windows + Laragon)

Ikuti langkah berurutan. Setiap langkah punya "hasil yang benar" supaya kamu tahu langkah itu berhasil sebelum lanjut.

### Langkah 0: Pastikan prasyarat terpasang

| Kebutuhan                      | Versi                                   | Cara cek        | Unduh                         |
| ------------------------------ | --------------------------------------- | --------------- | ----------------------------- |
| Laragon (berisi PHP dan MySQL) | PHP **8.1 atau lebih baru**             | `php -v`        | https://laragon.org/download/ |
| Node.js                        | **18 atau lebih baru** (disarankan LTS) | `node -v`       | https://nodejs.org            |
| Git (opsional)                 | apa saja                                | `git --version` | https://git-scm.com           |

Semua perintah dijalankan lewat **Terminal Laragon** (klik tombol **Terminal** di Laragon), karena `php` dan `mysql` sudah dikenali di sana.

```bash
php -v
node -v
php -m | findstr pdo_mysql
```

Hasil yang benar: PHP 8.1+, Node v18+, dan baris terakhir menampilkan `pdo_mysql`.

- Versi PHP terlalu lama? Laragon: **Menu → PHP → Version**.
- `pdo_mysql` tidak muncul? Laragon: **Menu → PHP → Extensions**, centang `pdo_mysql`.
- `node` tidak dikenali? Install Node.js, lalu tutup dan buka ulang Terminal Laragon.

### Langkah 1: Ambil project

**Opsi A: pakai Git**

```bash
git clone https://github.com/Rizkydi2/Kalender-Kita.git
cd Kalender-Kita
```

**Opsi B: tanpa Git:** di halaman repo klik **Code → Download ZIP**, ekstrak, lalu `cd` ke foldernya di Terminal Laragon.

Project boleh ditaruh di folder mana saja (tidak harus di `C:\laragon\www`).

### Langkah 2: Install dependensi

```bash
npm install
```

Hasil yang benar: selesai tanpa `ERR!` dan muncul folder `node_modules`.

### Langkah 3: Nyalakan MySQL dan siapkan database

1. Laragon → **Start All**.
2. Pilih **salah satu**:

**Database BARU** (belum pernah mengimpor sebelumnya): impor `backend/kalender_kita.sql`.

- phpMyAdmin (`http://localhost/phpmyadmin`, user `root`, password kosong) → tab **SQL** (jangan pilih database dulu) → tempel seluruh isi file → **Go**.
- Atau di Terminal Laragon: `mysql -u root < backend/kalender_kita.sql`

**Database LAMA** (sudah pernah mengimpor versi sebelumnya): jalankan **sekali** `backend/migrasi-02.sql` dengan cara yang sama. Ini menambah kolom milestone dan menghapus kolom prioritas. Data tidak hilang.

Hasil yang benar: database `kalender_kita` dengan tabel `projects`, `activities`, `activity_deps`.

Kalau password MySQL-mu **tidak kosong**, salin `backend/config/db.local.example.php` menjadi `backend/config/db.local.php` lalu isi `pass`.

### Langkah 4: Jalankan

```bash
npm start
```

Perintah ini menjalankan API PHP (`127.0.0.1:8000`) dan Vite sekaligus. Hasil yang benar:

```
[API] ... Development Server (http://127.0.0.1:8000) started
[WEB]   Local:   http://localhost:5173/
```

Biarkan terminal tetap terbuka. Alternatif: dua terminal terpisah, `npm run api` dan `npm run dev`.

### Langkah 5: Cek apakah berhasil

1. `http://127.0.0.1:8000/api/projects.php` menampilkan JSON yang diawali `[{"id":"p1","name":"Website Redesign"`.
2. Buka `http://localhost:5173`, lalu coba:
   - **Gunakan data contoh**: muncul 11 aktivitas, 4 milestone, dan timeline.
   - Tambah aktivitas dengan dependensi, ubah, hapus, lalu klik **Urungkan**.
   - Coba hapus **A01**: ditolak karena masih menjadi dependensi.
   - Ekspor backup JSON, lalu impor kembali.
   - **Refresh halaman**: data tetap ada (tersimpan di MySQL).

Hentikan dengan `Ctrl + C`.

## Menjalankan lagi / memperbarui

- Jalankan lagi: Laragon **Start All**, lalu `npm start`.
- Memperbarui: `git pull`, `npm install`. Kalau ada file `migrasi-XX.sql` baru, jalankan **sekali**.

## Mengosongkan data

Di phpMyAdmin (tab SQL): `DROP DATABASE kalender_kita;` lalu impor lagi `backend/kalender_kita.sql`.

## Kalau ada error

| Gejala                                             | Penyebab dan solusi                                                                                            |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `'php' is not recognized`                          | Pakai **Terminal Laragon**, atau **Menu Laragon → Tools → Path → Add Laragon to Path**.                        |
| `npm.ps1 cannot be loaded ...` (PowerShell)        | Pakai Terminal Laragon, atau jalankan sekali: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`            |
| Halaman: **"Tidak bisa terhubung ke server"**      | Buka `http://127.0.0.1:8000/api/projects.php`; pesan `detail` di sana menunjukkan penyebabnya (baris berikut). |
| `detail`: `Unknown database 'kalender_kita'`       | SQL belum diimpor (Langkah 3).                                                                                 |
| `detail`: `Unknown column 'milestone'`             | Database lama belum dimigrasi. Jalankan `backend/migrasi-02.sql` sekali.                                       |
| `detail`: `Access denied for user 'root'`          | Password MySQL tidak kosong. Buat `backend/config/db.local.php` (Langkah 3).                                   |
| `detail`: `could not find driver`                  | Ekstensi `pdo_mysql` belum aktif (Langkah 0).                                                                  |
| `detail`: `Connection refused`                     | MySQL belum jalan. Klik **Start All** di Laragon (port MySQL 3306).                                            |
| `Failed to listen on 127.0.0.1:8000`               | Port 8000 dipakai program lain. Tutup program itu atau cari dengan `netstat -ano \| findstr :8000`.            |
| Halaman putih / "Memuat data…" terus               | Tekan `F12`, cek Console dan tab Network. Pastikan `npm start` masih terbuka.                                  |
| `npm install` gagal                                | Cek `node -v` (min. 18) dan koneksi internet, lalu ulangi.                                                     |
| `git clone` meminta login / "Repository not found" | Repo masih Private. Jadikan Public, atau pakai Download ZIP.                                                   |

## Struktur folder

```
├── Asset/                    gambar banner dan logo
├── backend/
│   ├── api/                  endpoint PHP (projects.php, activities.php, _lib.php, _bootstrap.php)
│   ├── config/               koneksi database
│   ├── kalender_kita.sql     skema database baru
│   └── migrasi-02.sql        migrasi untuk database lama
├── src/
│   ├── main.jsx              antarmuka React
│   ├── api.js                pemanggil API
│   ├── cpm.js                perhitungan jadwal dari dependensi
│   ├── data.js               validasi data, backup JSON, CSV
│   ├── gantt.jsx             timeline / Gantt
│   ├── fx.js                 efek visual (smooth scroll, tilt, spotlight)
│   └── *.test.js             tes otomatis (npm test)
├── index.html
├── package.json
└── vite.config.js            proxy /api ke server PHP
```

## Catatan

- Data project dan aktivitas ada di **MySQL lokal masing-masing laptop**, jadi tidak otomatis terbagi antar anggota tim. Preferensi tampilan (tema, sidebar, zoom) ada di browser.
- ID aktivitas maksimal 10 karakter (batas kolom database).
- `npm test` memeriksa perhitungan jadwal dan validasi data.
- Aplikasi ini ditujukan untuk dijalankan lokal (mode pengembangan).
