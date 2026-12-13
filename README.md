# MediTrack — Sistem Informatika Medis Full-Stack

**MediTrack** adalah sistem pelayanan rumah sakit terintegrasi (*end-to-end*) yang menghubungkan **Administrator Rumah Sakit (Web)**, **Dokter Poliklinik (Mobile)**, dan **Pasien (Mobile)** secara *real-time* di atas **Firebase Spark Plan (100% Gratis, tanpa Cloud Functions & tanpa kartu kredit)**.

---

## Ringkasan Aplikasi & Tech Stack

| Modul | Folder | Teknologi Utama | Pengguna |
| :--- | :--- | :--- | :--- |
| **Web Admin RS** | `/web-admin` | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Firebase Modular SDK | Administrator Rumah Sakit (`admin`) |
| **Mobile App** | `/mobile` | React Native (Expo SDK 58 + Expo Router), TypeScript, `AsyncStorage`, `expo-notifications`, Firebase Modular SDK | Pasien (`patient`) & Dokter (`doctor`) dalam 1 aplikasi (*Role-Based Routing*) |
| **Keamanan DB** | `firestore.rules` | Cloud Firestore Security Rules berbasis Role (RBAC) | Seluruh role |

### Fitur Unggulan
- **Web Admin**: Dashboard KPI *real-time*, manajemen antrian *live* (`Panggil`, `Mulai Periksa`, `Selesai`, `Batalkan`), CRUD Master Poliklinik, CRUD Jadwal Dokter, Manajemen Akun Dokter & Pasien, serta tombol **Generate Data Demo** sekali klik.
- **Mobile Pasien**: Registrasi (default **Umum** + opsi **Simulasi BPJS 13 digit** dengan badge *"Mode Simulasi BPJS - Non-Integrasi"*), ambil nomor antrian online atomik (`runTransaction`), pantau status antrian *real-time*, jadwal minum obat harian + persentase kepatuhan, riwayat diagnosis & resep, serta **notifikasi lokal otomatis** (`expo-notifications`) lengkap dengan tombol **"Tes Pengingat (5 detik)"**.
- **Mobile Dokter**: Daftar antrian pasien hari ini *real-time*, banner peringatan merah **Riwayat Alergi Obat**, form pemeriksaan + resep multi-obat dinamis dengan preset jam otomatis (`1x`–`4x`), dan simpan atomik (`writeBatch`) ke `medical_records`, `prescriptions`, `medication_logs`, serta menyelesaikan antrian sekaligus.

---

## Prasyarat Sebelum Memulai

Pastikan perangkat Anda sudah memiliki:
1. **Node.js** (disarankan v22 LTS atau v24+).
2. **Aplikasi Expo Go (SDK 58)** terpasang di HP Android (Play Store) atau iPhone (App Store).
3. **Akun Google** untuk membuat proyek gratis di [Firebase Console](https://console.firebase.google.com/).

> **Catatan Pengguna Windows PowerShell**: Jika muncul error *"running scripts is disabled on this system"* saat menjalankan `npm` atau `npx`, gunakan **`npm.cmd`** dan **`npx.cmd`** (atau jalankan melalui **Command Prompt / CMD**).

---

## Langkah 1: Clone Repositori & Instalasi Paket

```bash
git clone <url-repositori-github-anda>
cd <nama-folder-proyek>
```

Instal dependensi untuk **Web Admin**:
```bash
cd web-admin
npm install
```

Instal dependensi untuk **Mobile App** (kembali ke root lalu masuk ke `mobile`):
```bash
cd ../mobile
npm install --legacy-peer-deps
```

---

## Langkah 2: Konfigurasi Firebase (Wajib Diisi Sendiri — 100% Gratis)

Demi keamanan database dan kuota, file `.env` / `.env.local` **tidak disertakan** di repositori GitHub ini. Setiap pengguna yang menjalankan proyek ini cukup membuat proyek Firebase gratis (**Spark Plan**) sendiri dengan langkah berikut:

### 2.1. Buat Proyek Firebase
1. Buka [Firebase Console](https://console.firebase.google.com/) dan login dengan akun Google.
2. Klik **Create a project** / **Add project** -> beri nama bebas (misal: `meditrack-rs`) -> klik **Continue**.
3. Matikan *Google Analytics* agar lebih cepat -> klik **Create project** -> **Continue**.

### 2.2. Aktifkan Autentikasi Email/Password
1. Di menu kiri klik **Build -> Authentication -> Get started**.
2. Pada tab **Sign-in method**, pilih **Email/Password**.
3. Aktifkan sakelar **Enable** paling atas (biarkan *Email link* tetap mati) -> klik **Save**.

### 2.3. Buat Database Cloud Firestore
1. Di menu kiri klik **Build -> Firestore Database -> Create database**.
2. **Select edition**: Pilih **Standard edition** *(jangan pilih Enterprise edition agar tetap gratis di Spark Plan dan mendukung automatic indexing)* -> klik **Next**.
3. **Database ID & location**: Biarkan ID **`(default)`**, pilih lokasi **`asia-southeast2 (Jakarta)`** (atau `asia-southeast1 (Singapore)`) -> klik **Next**.
4. **Configure**: Pilih **Start in production mode** -> lewati *Scheduled backups* -> klik **Create**.

### 2.4. Pasang Security Rules (`firestore.rules`)
1. Di halaman **Firestore Database**, buka tab **Rules**.
2. Salin seluruh isi file [`firestore.rules`](./firestore.rules) dari root proyek ini.
3. Hapus teks bawaan di editor Rules Firebase Console, tempelkan kode tadi, lalu klik **Publish**.

### 2.5. Ambil `firebaseConfig` & Buat File Environment
1. Klik ikon **Settings (⚙️) -> General** di pojok kiri atas Firebase Console.
2. Gulir ke bawah ke bagian **Your apps** -> klik ikon Web **`</>`**.
3. Beri nama aplikasi (misal `MediTrack`) -> klik **Register app** *(jangan centang Hosting)*.
4. Salin nilai `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, dan `appId`, lalu buat **2 file** berikut *(tulis tanpa tanda kutip dan tanpa koma di ujung baris)*:

**A. File `web-admin/.env.local`** *(contoh ada di `web-admin/.env.example`)*:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=ISI_API_KEY_ANDA
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=ISI_AUTH_DOMAIN_ANDA
NEXT_PUBLIC_FIREBASE_PROJECT_ID=ISI_PROJECT_ID_ANDA
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=ISI_STORAGE_BUCKET_ANDA
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=ISI_SENDER_ID_ANDA
NEXT_PUBLIC_FIREBASE_APP_ID=ISI_APP_ID_ANDA
```

**B. File `mobile/.env`** *(contoh ada di `mobile/.env.example` — nilainya sama persis dengan di atas)*:
```env
EXPO_PUBLIC_FIREBASE_API_KEY=ISI_API_KEY_ANDA
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=ISI_AUTH_DOMAIN_ANDA
EXPO_PUBLIC_FIREBASE_PROJECT_ID=ISI_PROJECT_ID_ANDA
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=ISI_STORAGE_BUCKET_ANDA
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=ISI_SENDER_ID_ANDA
EXPO_PUBLIC_FIREBASE_APP_ID=ISI_APP_ID_ANDA
```

---

## Langkah 3: Menjalankan Aplikasi

Jalankan **2 terminal secara bersamaan** (1 untuk Web Admin, 1 untuk Mobile App):

### Terminal 1 — Menjalankan Web Admin (`/web-admin`)
```bash
cd web-admin
npm run dev
```
Tunggu hingga muncul `✓ Ready`, lalu buka browser di **`http://localhost:3000`**.

### Terminal 2 — Menjalankan Mobile App (`/mobile`) di HP (Expo Go)
1. Pastikan **HP dan Laptop terhubung ke Wi-Fi / Hotspot yang sama**.
2. Jalankan perintah berikut:
   ```bash
   cd mobile
   npx expo start -c
   ```
   *(Jika jaringan Wi-Fi memblokir koneksi lokal / gagal konek di HP, gunakan `npx expo start -c --tunnel`).*
3. **Scan QR Code di Terminal**:
   - **Android**: Buka aplikasi **Expo Go** -> ketuk **Scan QR code** -> arahkan ke QR Code di terminal.
   - **iPhone (iOS)**: Buka aplikasi **Kamera** bawaan -> arahkan ke QR Code -> ketuk banner **Open in Expo Go**.

---

## Langkah 4: Panduan Menggunakan Web Admin (`/web-admin`)

### 1. Setup Akun Admin Pertama (Hanya 1x di Awal)
1. Buka `http://localhost:3000/login`.
2. Klik tombol **"Belum ada Admin? Setup Akun Admin Pertama"**.
3. Masukkan nama, email (misal `admin@meditrack.id`), dan kata sandi (min. 6 karakter) -> klik **Buat Akun Admin Pertama**.
   *(Setelah 1 akun Admin dibuat, fitur bootstrap ini terkunci otomatis demi keamanan).*

### 2. Mengisi Data Demo Sekali Klik *(Direkomendasikan untuk Pengujian)*
1. Setelah masuk ke Dashboard Web Admin, klik menu **Generate Data Demo (`DEV`)** di sidebar kiri.
2. Klik **"Generate Data Demo Sekarang"**.
3. Sistem otomatis membuat:
   - **3 Poliklinik**: Poli Umum (`UM`), Poli Gigi (`GG`), Poli Penyakit Dalam (`PD`).
   - **3 Akun Dokter** beserta jadwal praktik Senin–Minggu.
   - **2 Akun Pasien** (1 pasien `Simulasi BPJS` dengan riwayat alergi obat, 1 pasien `Umum`).
   - **4 Contoh Antrian Hari Ini**, **1 Rekam Medis**, **1 Resep**, dan **Jadwal Minum Obat Hari Ini**.

#### Daftar Akun Demo Siap Pakai (Untuk Login di Aplikasi Mobile)
| Role | Nama & Poliklinik / Keterangan | Email | Kata Sandi |
| :--- | :--- | :--- | :--- |
| **Dokter** | `dr. Andi Pratama` (**Poli Umum**) | `dr.andi@meditrack.id` | `Demo1234!` |
| **Dokter** | `drg. Siti Rahma` (**Poli Gigi**) | `drg.siti@meditrack.id` | `Demo1234!` |
| **Dokter** | `dr. Budi Santoso, Sp.PD` (**Poli Penyakit Dalam**) | `dr.budi@meditrack.id` | `Demo1234!` |
| **Pasien** | `Rina Wulandari` (Simulasi BPJS `0001234567891` + Alergi Penisilin) | `rina.pasien@meditrack.id` | `Demo1234!` |
| **Pasien** | `Agus Saputra` (Pasien Umum) | `agus.pasien@meditrack.id` | `Demo1234!` |

### 3. Operasional Harian di Web Admin
- **Dashboard Ringkasan (`/dashboard`)**: Memantau KPI antrian *real-time* (Total, Menunggu, Diperiksa, Selesai) serta beban layanan per poliklinik & daftar dokter bertugas.
- **Manajemen Antrian (`/queues`)**: Filter antrian berdasarkan tanggal, poliklinik, status, atau nama. Klik tombol cepat **`Panggil`**, **`Mulai Periksa`**, **`Selesai`**, atau **`Batalkan`** — perubahan langsung tampil *real-time* di HP Pasien dan Dokter.
- **Master Poliklinik (`/clinics`)**: Tambah, edit, aktifkan/nonaktifkan, atau hapus poliklinik beserta kode prefix nomor antrian (`UM`, `GG`, `PD`, dll.).
- **Jadwal Dokter (`/schedules`)**: Atur hari (`Senin`–`Minggu`) dan jam praktik dokter per poliklinik.
- **Akun Dokter & Pasien (`/users`)**: Tambah akun **Dokter baru** (beserta penugasan Poliklinik & Spesialisasi) atau **Pasien baru** langsung dari browser tanpa memutus sesi login Admin.

---

## Langkah 5: Panduan Menggunakan Aplikasi Mobile (`/mobile`)

Aplikasi mobile menggunakan **Role-Based Routing**: cukup 1 aplikasi yang sama, lalu tampilan otomatis menyesuaikan apakah pengguna login sebagai **Pasien** atau **Dokter**.

### A. Cara Pakai untuk Role Pasien (`patient`)
1. **Login atau Registrasi**:
   - Login memakai akun pasien demo (`rina.pasien@meditrack.id` / `Demo1234!`) atau klik **"Daftar Akun Pasien"** untuk membuat akun baru.
   - Saat registrasi, penjamin default adalah **Pasien Umum**. Aktifkan toggle **Mode Simulasi BPJS** jika ingin mengisi 13 digit nomor dummy BPJS (dilengkapi validasi format dan badge *"Mode Simulasi BPJS - Non-Integrasi"*).
2. **Beranda & Jadwal Minum Obat Hari Ini (Tab `Beranda & Obat`)**:
   - Memantau **Kartu Antrian Aktif Hari Ini** (menampilkan Nomor Antrian, Poliklinik, Dokter Pemeriksa, dan peringatan saat status menjadi `Dipanggil`).
   - Melihat **Persentase Kepatuhan Minum Obat Harian** dan daftar obat hari ini (Jam minum, Nama & Dosis, Frekuensi, Badge warna *Sebelum / Sesudah / Bersama Makan*, serta Dokter & Poliklinik pemberi resep).
   - Ketuk tombol **"Sudah Diminum"** untuk mencatat kepatuhan obat.
   - Ketuk **"Tes Pengingat (5 dtk)"** untuk menguji pop-up notifikasi lokal `expo-notifications` secara langsung.
3. **Ambil & Pantau Antrian Online (Tab `Antrian`)**:
   - Pilih **Poliklinik** -> pilih **Tanggal Kunjungan** -> pilih **Dokter yang bertugas** -> pilih **Penjamin** (`Umum` / `Simulasi BPJS`) -> tekan **"Ambil Nomor Antrian Sekarang"**.
   - Nomor antrian berurutan (misal `UM-003`) terbit otomatis via `runTransaction` dan statusnya terpantau *real-time*.
4. **Riwayat Diagnosis & Resep (Tab `Riwayat`)**:
   - Melihat seluruh riwayat pemeriksaan dokter, lengkap dengan tanggal kunjungan, Poliklinik, Nama Dokter yang Menangani, diagnosis (+ kode ICD-10), catatan dokter, dan rincian obat resepnya.
5. **Profil & Pengingat (Tab `Profil`)**:
   - Memperbarui data diri, daftar **Riwayat Alergi Obat**, preferensi penjamin, tombol **"Tes Pengingat (5 detik)"**, dan tombol **Keluar**.

### B. Cara Pakai untuk Role Dokter (`doctor`)
*(Akun dokter dibuat oleh Admin melalui Web Admin menu **Akun Dokter & Pasien** atau via **Generate Data Demo**).*
1. **Login Dokter**:
   - Di layar login aplikasi Mobile, masukkan email & sandi dokter (misal `dr.andi@meditrack.id` / `Demo1234!`). Sistem otomatis masuk ke **Dashboard Dokter**.
2. **Daftar Antrian Pasien Hari Ini**:
   - Memantau pasien yang mendaftar ke jadwal dokter hari ini secara *real-time* (dengan filter status `Semua`, `Menunggu`, `Dipanggil`, `Diperiksa`, `Selesai`).
   - Ketuk **`Panggil`** untuk memanggil pasien, atau **`Periksa & Buat Resep`** untuk memulai pemeriksaan.
3. **Form Pemeriksaan Klinis & Resep Terstruktur**:
   - Periksa identitas pasien dan perhatikan **Banner Peringatan Merah Riwayat Alergi Obat** di bagian atas layar.
   - Isi **Keluhan Utama**, **Diagnosis Kerja**, **Kode ICD-10** *(opsional)*, dan **Catatan Dokter**.
   - Tambahkan satu atau beberapa obat di bagian **Resep Obat Terstruktur** (pilih frekuensi `1x`–`4x` sehari agar jam minum terisi otomatis dan tetap bisa diedit manual, pilih aturan makan, dan isi durasi hari).
   - Ketuk **"Simpan Pemeriksaan & Terbitkan Resep"**: sistem secara atomik (`writeBatch`) menyimpan rekam medis, resep, men-generate seluruh jadwal minum obat harian ke akun Pasien, dan menandai antrian selesai (`completed`).

---

## Troubleshooting Ringkas

- **PowerShell Windows menolak `npm` / `npx`**: Gunakan `npm.cmd` dan `npx.cmd`, atau gunakan terminal **Command Prompt (CMD)**.
- **Perubahan file `.env` / `.env.local` belum terbaca**: Hentikan server dengan `Ctrl + C`, lalu jalankan ulang (`npm run dev` untuk Web Admin, atau `npx expo start -c` untuk Mobile).
- **HP gagal tersambung saat scan QR Code**: Pastikan HP & Laptop di Wi-Fi yang sama, atau jalankan `npx expo start -c --tunnel`.
- **Error *Missing or insufficient permissions* di Firestore**: Pastikan isi [`firestore.rules`](./firestore.rules) sudah ditempel di Firebase Console -> Firestore -> Rules dan tombol **Publish** sudah diklik.
