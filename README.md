# MediTrack — Sistem Informatika Medis Full-Stack

**MediTrack** adalah sistem pelayanan rumah sakit terintegrasi (*end-to-end*) yang menghubungkan **Administrator Rumah Sakit (Web)**, **Dokter Poliklinik (Mobile)**, dan **Pasien (Mobile)** secara *real-time* di atas **Firebase Spark Plan (100% Gratis, tanpa Cloud Functions & tanpa kartu kredit)**.

---

## Ringkasan Aplikasi & Tech Stack

| Modul | Folder | Teknologi Utama | Pengguna |
| :--- | :--- | :--- | :--- |
| **Web Admin RS** | `/web-admin` | Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Firebase Modular SDK | Administrator Rumah Sakit (`admin`) |
| **Mobile App** | `/mobile` | React Native (Expo SDK 58 + Expo Router), TypeScript, `AsyncStorage`, `expo-notifications`, `@react-native-community/datetimepicker`, Firebase Modular SDK | Pasien (`patient`) & Dokter (`doctor`) dalam 1 aplikasi (*Role-Based Routing*) |
| **Keamanan DB** | `firestore.rules` | Cloud Firestore Security Rules berbasis Role (RBAC) | Seluruh role |

### Fitur Unggulan Terbaru
- **Web Admin (`/web-admin`)**:
  - **Dashboard KPI Real-Time** & ringkasan beban pelayanan per poliklinik (antrian terbaru selalu di paling atas).
  - **Manajemen Antrian Terpisah (2 Tab)**:
    - *Daftar Antrian Masuk*: Admin menetapkan **Dokter yang tersedia** sesuai jadwal poliklinik & hari kunjungan (+ opsi *Batalkan*).
    - *Panggilan & Pemeriksaan Dokter*: Monitor *real-time* status layanan yang sedang ditangani Dokter.
  - **Master Data Lengkap**: CRUD Poliklinik, **Checklist Multi-Hari Jadwal Dokter (`Senin`–`Minggu`)** via `writeBatch()`, Manajemen Akun Dokter/Pasien/Admin (dengan kalender tanggal lahir), dan tombol **Generate Data Demo** sekali klik.
- **Mobile Pasien (`/mobile` — Role `patient`)**:
  - Registrasi (kalender tanggal lahir, default **Pasien Umum** + opsi **Simulasi BPJS 13 digit** dengan badge *"Mode Simulasi BPJS - Non-Integrasi"*).
  - **Halaman Khusus Daftar Antrian Baru** (dari tombol *Ambil Antrian* di Beranda): pilih Poliklinik, pilih Tanggal Kunjungan bebas lewat Kalender, dan isi **Keluhan / Gejala yang Dirasakan** *(dokter ditetapkan oleh Admin)*.
  - **Notifikasi Otomatis Antrian ($\le 3$ Pasien Lagi)**: Menampilkan indikator *live* nomor yang sedang dipanggil di poli serta otomatis mengirim notifikasi lokal saat giliran tinggal $\le 3$ pasien lagi (*"Segera menuju Rumah Sakit!"*) dan saat nomor sendiri dipanggil.
  - **Jadwal Minum Obat Hari Ini & Kepatuhan Harian**: Checklist *"Sudah Diminum"*, persentase kepatuhan, pengingat lokal terjadwal (`expo-notifications`), tombol **"Tes Pengingat (5d)"**, **Riwayat Diagnosis & Resep**, serta **Profil Pasien** bergaya kartu identitas RS.
- **Mobile Dokter (`/mobile` — Role `doctor`)**:
  - **Navigasi Bottom Tabs Seragam** (`Antrian`, `Jadwal`, `Profil`).
  - **Pemilih Tanggal Antrian** (default *Hari Ini* dengan tombol penuh; tanggal besok/kemarin otomatis *Read-Only* untuk pratinjau jadwal & arsip).
  - **Pemisahan Tab `Daftar Antrian` vs `Panggilan`**: Seluruh aksi *Panggil Pasien Masuk* -> *Mulai Periksa & Buat Resep* -> *Selesai* dikendalikan penuh oleh Dokter.
  - **Form Pemeriksaan & Resep Atomik (`writeBatch`)**: Banner peringatan merah **Riwayat Alergi Obat**, keluhan awal pasien **otomatis terisi ke Anamnesis**, form resep multi-obat dengan preset jam otomatis (`1x`–`4x`), dan penyimpanan atomik ke `medical_records`, `prescriptions`, `medication_logs`, serta penyelesaian `queues`.
- **Tampilan Responsif**: Skala huruf & tata letak Mobile otomatis menyesuaikan ukuran/DPI layar berbagai perangkat HP.

---

## Prasyarat Sebelum Memulai

1. **Node.js** (disarankan v22 LTS atau v24+).
2. **Aplikasi Expo Go (SDK 58)** terpasang di HP Android (Play Store) atau iPhone (App Store).
3. **Akun Google** untuk membuat proyek gratis di [Firebase Console](https://console.firebase.google.com/).

> **Catatan Windows PowerShell**: Jika muncul error *"running scripts is disabled on this system"*, gunakan **`npm.cmd`** dan **`npx.cmd`** (atau jalankan lewat **Command Prompt / CMD**).

---

## Langkah 1: Clone Repositori & Instalasi Paket

```bash
git clone <url-repositori-github-anda>
cd <nama-folder-proyek>
```

Instal dependensi **Web Admin**:
```bash
cd web-admin
npm install
```

Instal dependensi **Mobile App**:
```bash
cd ../mobile
npm install --legacy-peer-deps
```

---

## Langkah 2: Konfigurasi Firebase (Wajib Diisi Sendiri — 100% Gratis)

File `.env` / `.env.local` **tidak disertakan** di GitHub demi keamanan database Anda. Ikuti langkah berikut di [Firebase Console](https://console.firebase.google.com/):

1. **Buat Proyek Firebase (Spark Plan)**: Klik **Create a project**, beri nama (mis. `meditrack-rs`), matikan Google Analytics -> **Create project**.
2. **Aktifkan Authentication**: Buka **Build -> Authentication -> Get started -> Sign-in method -> Email/Password** -> aktifkan **Enable** -> **Save**.
3. **Buat Cloud Firestore**: Buka **Build -> Firestore Database -> Create database** -> pilih **Standard edition** *(jangan Enterprise)* -> Database ID **`(default)`**, lokasi **`asia-southeast2 (Jakarta)`** -> **Start in production mode** -> **Create**.
4. **Pasang Security Rules**: Buka tab **Rules** di Firestore Database, salin seluruh isi [`firestore.rules`](./firestore.rules) dari root proyek ini, tempelkan ke editor, lalu klik **Publish**.
5. **Ambil `firebaseConfig`**: Klik ikon **Settings (⚙️) -> General** -> gulir ke **Your apps** -> klik ikon Web **`</>`** -> daftarkan app (`MediTrack`), lalu salin kredensial ke **2 file** berikut *(tanpa tanda kutip dan tanpa koma)*:

**A. `web-admin/.env.local`** *(contoh: `web-admin/.env.example`)*:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=ISI_API_KEY_ANDA
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=ISI_AUTH_DOMAIN_ANDA
NEXT_PUBLIC_FIREBASE_PROJECT_ID=ISI_PROJECT_ID_ANDA
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=ISI_STORAGE_BUCKET_ANDA
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=ISI_SENDER_ID_ANDA
NEXT_PUBLIC_FIREBASE_APP_ID=ISI_APP_ID_ANDA
```

**B. `mobile/.env`** *(contoh: `mobile/.env.example` — nilai sama persis)*:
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

Jalankan **2 terminal secara bersamaan**:

### Terminal 1 — Web Admin (`/web-admin`)
```bash
cd web-admin
npm run dev
```
Buka browser di **`http://localhost:3000`**.

### Terminal 2 — Mobile App (`/mobile` di Expo Go)
```bash
cd mobile
npx expo start -c
```
*(Untuk akses jarak jauh / beda Wi-Fi, gunakan `npx expo start -c --tunnel` setelah `npx expo login`, atau `npx expo start -c --tunnel ngrok`).*
Scan QR Code melalui aplikasi **Expo Go** (Android) atau **Kamera** (iPhone).

---

## Langkah 4: Panduan Pemakaian (Alur End-to-End)

### 1. Setup Awal di Web Admin (`/web-admin`)
1. Buka `http://localhost:3000/login` -> klik **"Belum ada Admin? Setup Akun Admin Pertama"** untuk membuat akun Admin pertama (terkunci otomatis setelah 1x dibuat).
2. Masuk ke menu **Generate Data Demo (`DEV`)** -> klik **"Generate Data Demo Sekarang"** untuk mengisi 3 Poliklinik, 3 Dokter + jadwal, 2 Pasien, dan contoh antrian/resep.

#### Akun Demo Siap Pakai (Mobile App)
| Role | Nama & Poliklinik / Keterangan | Email | Kata Sandi |
| :--- | :--- | :--- | :--- |
| **Dokter** | `dr. Andi Pratama` (**Poli Umum**) | `dr.andi@meditrack.id` | `Demo1234!` |
| **Dokter** | `drg. Siti Rahma` (**Poli Gigi**) | `drg.siti@meditrack.id` | `Demo1234!` |
| **Dokter** | `dr. Budi Santoso, Sp.PD` (**Poli Penyakit Dalam**) | `dr.budi@meditrack.id` | `Demo1234!` |
| **Pasien** | `Rina Wulandari` (Simulasi BPJS + Alergi Penisilin) | `rina.pasien@meditrack.id` | `Demo1234!` |
| **Pasien** | `Agus Saputra` (Pasien Umum) | `agus.pasien@meditrack.id` | `Demo1234!` |

### 2. Alur Layanan Harian (Pasien -> Admin -> Dokter -> Pasien)
1. **Pasien Daftar Antrian (Mobile)**: Dari tab **Beranda**, ketuk **`Ambil Antrian`** -> pilih Poliklinik, Tanggal Kunjungan lewat Kalender, tulis **Keluhan / Gejala**, pilih Penjamin (`Umum` / `Simulasi BPJS`) -> nomor antrian terbit dan langsung diarahkan ke tab **Antrian** (terbaru di paling atas).
2. **Admin Menugaskan Dokter (Web Admin)**: Buka menu **Manajemen Antrian** -> tab **Daftar Antrian Masuk** -> lihat keluhan pasien, pilih dokter yang tersedia pada hari tersebut dari dropdown, lalu klik **`Tugaskan`**.
3. **Dokter Memanggil & Memeriksa (Mobile Dokter)**:
   - Di tab **Antrian -> Daftar Antrian**, ketuk **`Panggil Pasien Masuk`** (otomatis memperbarui nomor panggilan aktif poli sehingga pasien lain yang tinggal $\le 3$ antrian lagi mendapat notifikasi bersiap ke RS).
   - Pasien berpindah ke tab **Panggilan** -> ketuk **`Mulai Periksa & Buat Resep`** -> perhatikan peringatan merah **Alergi Obat** & **Keluhan Awal** yang sudah terisi otomatis -> isi diagnosis, kode ICD-10, dan daftar obat -> ketuk **Simpan Pemeriksaan & Terbitkan Resep**.
4. **Pasien Memantau Obat & Riwayat (Mobile Pasien)**:
   - Di tab **Beranda & Obat**: cek jadwal minum obat hari ini, centang **`Sudah Diminum`** untuk menaikkan persentase kepatuhan, dan gunakan **`Tes Pengingat (5d)`** untuk demo notifikasi lokal.
   - Di tab **Riwayat**: lihat seluruh riwayat diagnosis, catatan dokter, dan detail obat resep.

---

## Troubleshooting Ringkas

- **PowerShell Windows menolak `npm` / `npx`**: Gunakan `npm.cmd` dan `npx.cmd`, atau gunakan **Command Prompt (CMD)**.
- **Perubahan `.env` belum terbaca**: Hentikan server (`Ctrl + C`) lalu jalankan ulang (`npm run dev` / `npx expo start -c`).
- **Error *Missing or insufficient permissions* di Firestore**: Pastikan isi terbaru [`firestore.rules`](./firestore.rules) sudah ditempel di Firebase Console -> Firestore Database -> Rules lalu diklik **Publish**.
