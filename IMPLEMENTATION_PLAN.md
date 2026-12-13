# IMPLEMENTATION PLAN — MediTrack (Sistem Informatika Medis Full-Stack)

Dokumen ini merinci arsitektur, struktur direktori, daftar paket, rancangan skema & strategi query Cloud Firestore (tanpa composite index manual & 100% gratis di Firebase Spark Plan), serta tahapan implementasi proyek **MediTrack**.

---

## 1. Arsitektur & Prinsip Teknis Utama

1. **100% Firebase Spark Plan (Tanpa Cloud Functions)**:
   - Seluruh operasi bisnis dijalankan dari sisi klien menggunakan **Firebase JS Modular SDK (`firebase` v10/v11+)** yang diamankan dengan `firestore.rules` berbasis *Role-Based Access Control (RBAC)*.
   - **Nomor Antrian Otomatis & Anti-Bentrok**: Menggunakan `runTransaction()` pada dokumen `queue_counters/{clinicId}_{YYYY-MM-DD}`.
   - **Pemeriksaan, Resep & Jadwal Obat Atomik**: Menggunakan `writeBatch()` untuk menyimpan `medical_records`, `prescriptions`, seluruh dokumen harian `medication_logs` (`durationDays × scheduleTimes.length`), dan memperbarui status `queues` menjadi `completed` secara bersamaan.
2. **Kompatibilitas Penuh dengan Expo Go**:
   - Aplikasi `/mobile` hanya memakai paket JavaScript & modul resmi Expo SDK (`expo-router`, `expo-notifications`, `@react-native-async-storage/async-storage`) serta Firebase JS SDK murni tanpa native module kustom.
   - Persistensi sesi login dikonfigurasi dengan `initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })` dilengkapi *guard* `getApps()` agar aman terhadap Fast Refresh.
3. **Konsistensi Tanggal Lokal (`YYYY-MM-DD`)**:
   - Menggunakan helper waktu lokal (`formatLocalDate`) dan bukan `toISOString().slice(0, 10)` (UTC) agar tanggal antrian dan jadwal minum obat tidak bergeser hari pada pukul 00:00–06:59 WIB.
4. **Pembuatan Akun / Seed Demo Tanpa Memutus Sesi Admin**:
   - Pada `/web-admin`, pembuatan akun Dokter/Pasien baru dan fitur **Generate Data Demo** menggunakan instance Firebase sekunder (`initializeApp(config, "secondary")`) sehingga sesi login Admin aktif tidak ter-logout otomatis.

---

## 2. Struktur Folder Proyek

```text
. (Root Proyek: MediTrack)
├── IMPLEMENTATION_PLAN.md
├── README.md
├── firestore.rules
├── web-admin/                          # Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── components.json                 # Konfigurasi shadcn/ui
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx                # Redirect otomatis ke /dashboard atau /login
│       │   ├── (auth)/
│       │   │   └── login/page.tsx      # Login khusus Admin (+ opsi bootstrap akun admin pertama di dev)
│       │   └── (admin)/
│       │       ├── layout.tsx          # Sidebar navigasi + AuthGuard role === 'admin'
│       │       ├── dashboard/page.tsx  # KPI Real-Time & Ringkasan Antrian per Poli
│       │       ├── queues/page.tsx     # Manajemen Antrian Real-Time (Panggil, Periksa, Selesai, Batal)
│       │       ├── clinics/page.tsx    # CRUD Master Poliklinik
│       │       ├── schedules/page.tsx  # CRUD Jadwal Praktik Dokter
│       │       ├── users/page.tsx      # Daftar & Tambah Akun Dokter / Pasien / Admin
│       │       └── demo-seed/page.tsx  # Halaman "Generate Data Demo" (khusus mode development)
│       ├── components/
│       │   ├── ui/                     # Komponen shadcn/ui (Button, Card, Badge, Table, Dialog, Select, Input, Tabs, dll.)
│       │   ├── layout/                 # Sidebar, Topbar, RoleGuard
│       │   └── shared/                 # PaymentBadge (Umum / Simulasi BPJS), QueueStatusBadge
│       ├── context/
│       │   └── AuthContext.tsx         # State Firebase Auth + profil users/{uid}
│       ├── lib/
│       │   ├── firebase.ts             # Inisialisasi Firebase App utama & sekunder (seed/create user)
│       │   ├── date.ts                 # Helper format tanggal lokal YYYY-MM-DD & hari Indonesia
│       │   ├── seed.ts                 # Logika "Generate Data Demo" sekali klik
│       │   └── utils.ts                # Helper cn() Tailwind
│       └── types/
│           └── meditrack.ts            # Definisi tipe data TypeScript seragam (8 koleksi Firestore)
│
└── mobile/                             # React Native (Expo + Expo Router) + TypeScript
    ├── .env.example
    ├── app.json                        # Konfigurasi Expo & plugin expo-notifications
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── app/
        │   ├── _layout.tsx             # Root layout: AuthProvider + NotificationInitializer + Role Router
        │   ├── index.tsx               # Splash / Gatekeeper redirect berdasarkan role ('patient' | 'doctor')
        │   ├── (auth)/
        │   │   ├── _layout.tsx
        │   │   ├── login.tsx           # Login Pasien & Dokter
        │   │   └── register.tsx        # Registrasi Pasien (Default Umum + Toggle Simulasi BPJS 13 digit)
        │   ├── (patient)/
        │   │   ├── _layout.tsx         # Bottom Tabs Pasien
        │   │   ├── index.tsx           # Dashboard Pasien: Antrian Aktif + Checklist Obat Hari Ini + % Kepatuhan
        │   │   ├── queue.tsx           # Ambil Antrian Online (runTransaction) + Pantau Antrian Real-Time
        │   │   ├── history.tsx         # Riwayat Diagnosis (medical_records) & Detail Resep (prescriptions)
        │   │   └── profile.tsx         # Profil, Alergi, Mode Simulasi BPJS, & Tombol "Tes Pengingat (5 detik)"
        │   └── (doctor)/
        │       ├── _layout.tsx         # Stack / Tabs Navigasi Dokter
        │       ├── index.tsx           # Daftar Antrian Pasien Hari Ini Real-Time (filter status)
        │       ├── examine/[queueId].tsx # Form Pemeriksaan, Warning Alergi, Resep Dinamis & Simpan Atomik (writeBatch)
        │       └── profile.tsx         # Profil Dokter, Poli & Jadwal Praktik
        ├── components/
        │   ├── QueueCard.tsx
        │   ├── MedicationItemCard.tsx  # Item obat: Jam, Nama & Dosis, Frekuensi, Badge Warna Makan, Tombol Centang
        │   ├── BpjsSimulationBadge.tsx # Badge jelas "Mode Simulasi BPJS - Non-Integrasi"
        │   └── PrescriptionFormItem.tsx# Sub-form obat dinamis dokter + preset jam otomatis (1x–4x)
        ├── context/
        │   └── AuthContext.tsx
        ├── services/
        │   ├── firebase.ts             # Firebase Modular + initializeAuth(getReactNativePersistence(AsyncStorage))
        │   ├── queueService.ts         # runTransaction() untuk queue_counters & pembuatan antrian
        │   ├── examinationService.ts   # writeBatch() untuk medical_records + prescriptions + medication_logs + queues
        │   └── notificationService.ts  # Penjadwalan lokal expo-notifications & fitur tes 5 detik
        ├── utils/
        │   └── date.ts                 # Helper tanggal lokal YYYY-MM-DD & kalkulasi rentang tanggal resep
        └── types/
            └── meditrack.ts            # Definisi tipe data TypeScript seragam (identik dengan web-admin)
```

---

## 3. Daftar Paket (Dependencies)

### A. `/web-admin` (Next.js App Router)
- **Core**: `next`, `react`, `react-dom`, `typescript`
- **Firebase**: `firebase` (v11.x — Modular JS SDK)
- **Styling & UI (`shadcn/ui`)**:
  - `tailwindcss`, `@tailwindcss/postcss` (atau `postcss`, `autoprefixer`), `tailwindcss-animate`
  - `class-variance-authority`, `clsx`, `tailwind-merge`
  - `lucide-react` (ikon medis, antrian, status)
  - Primitif Radix UI untuk komponen `shadcn/ui`: `@radix-ui/react-dialog`, `@radix-ui/react-select`, `@radix-ui/react-tabs`, `@radix-ui/react-slot`, `@radix-ui/react-label`, `@radix-ui/react-switch`, `@radix-ui/react-alert-dialog`
  - `sonner` (notifikasi toast umpan balik aksi admin)

### B. `/mobile` (React Native Expo + Expo Router)
- **Core**: `expo`, `react`, `react-native`, `typescript`, `expo-router`, `expo-linking`, `expo-constants`, `expo-status-bar`, `react-native-safe-area-context`, `react-native-screens`
- **Firebase & Storage**:
  - `firebase` (v11.x — Modular JS SDK)
  - `@react-native-async-storage/async-storage` (persistensi login Firebase Auth)
- **Notifikasi Lokal**:
  - `expo-notifications` (penjadwalan pengingat minum obat lokal & tes pengingat 5 detik)
  - `expo-device` (pengecekan izin notifikasi perangkat)
- **UI & Ikon**:
  - `@expo/vector-icons` (Ionicons / MaterialCommunityIcons)

---

## 4. Skema Koleksi (Denormalisasi Dokter & Poliklinik) & Rancangan Query Firestore

### Denormalisasi Nama Dokter yang Menangani & Poliklinik (`doctorName` & `clinicName`)
Agar informasi **Dokter Pemeriksa** dan **Poliklinik** selalu tampil instan di seluruh layar tanpa *join* berulang ke Firestore, field `doctorId`, `doctorName`, `clinicId`, dan `clinicName` disimpan secara terdenormalisasi di setiap koleksi transaksi:
1. **`users/{uid}`**: Menyimpan profil pengguna; khusus role `doctor` memiliki `specialization`, `clinicId`, dan `clinicName`.
2. **`clinics/{clinicId}`**: `name` (mis. `"Poli Umum"`), `code` (`"UM"`), `isActive`.
3. **`doctor_schedules/{scheduleId}`**: `doctorId`, **`doctorName`**, `clinicId`, **`clinicName`**, `dayOfWeek`, `startTime`, `endTime`, `isActive`.
4. **`queues/{queueId}`**: `queueNumber`, `visitDate`, `patientId`, `patientName`, `doctorId`, **`doctorName`**, `clinicId`, **`clinicName`**, `paymentMethod`, `bpjsNumber`, `bpjsSimulationStatus`, `status`.
   - *Ditampilkan di*: Kartu Antrian Aktif Pasien, Daftar Antrian Dokter, dan Tabel Antrian Real-Time Web Admin.
5. **`medical_records/{recordId}`**: `queueId`, `patientId`, `patientName`, `doctorId`, **`doctorName`**, `clinicId`, **`clinicName`**, `visitDate`, `chiefComplaint`, `diagnosis`, `icd10Code`, `doctorNotes`, `createdAt`.
   - *Ditampilkan di*: Menu **Riwayat Diagnosis & Resep** pasien (lengkap dengan nama dokter yang menangani & asal poliklinik).
6. **`prescriptions/{prescriptionId}`**: `medicalRecordId`, `queueId`, `patientId`, `doctorId`, **`doctorName`**, `clinicId`, **`clinicName`**, `diagnosisSummary`, `items[]`, `createdAt`.
   - *Ditampilkan di*: Detail resep obat pasien (menampilkan dokter pemberi resep & poliklinik).
7. **`medication_logs/{logId}`**: `prescriptionId`, `itemId`, `patientId`, `doctorId`, **`doctorName`**, **`clinicName`**, `medicineName`, `dosage`, `frequencyPerDay`, `mealInstruction`, `scheduledDate`, `scheduledTime`, `status`, `takenAt`.
   - *Ditampilkan di*: **Jadwal Minum Obat Hari Ini** di Dashboard Pasien (agar pasien tahu setiap obat diresepkan oleh dokter siapa & dari poli mana, terutama bila berobat ke lebih dari 1 poli).

### Contoh Data Dokter & Poliklinik pada Fitur "Generate Data Demo"
| Poliklinik (`clinicName`) | Kode (`code`) | Nama Dokter yang Menangani (`doctorName`) | Spesialisasi |
| :--- | :---: | :--- | :--- |
| **Poli Umum** | `UM` | `dr. Andi Pratama` | Dokter Umum |
| **Poli Gigi** | `GG` | `drg. Siti Rahma` | Dokter Gigi |
| **Poli Penyakit Dalam** | `PD` | `dr. Budi Santoso, Sp.PD` | Spesialis Penyakit Dalam |

### Prinsip Menghindari Error `FAILED_PRECONDITION (Requires Composite Index)`
Cloud Firestore **wajib** meminta *Composite Index* apabila sebuah query menggabungkan:
1. Filter `where()` pada satu field + `orderBy()` pada field berbeda, **atau**
2. Filter range/inequality (`in`, `<`, `>`) + `orderBy()` / field lain.

Sebaliknya, Cloud Firestore **otomatis mendukung tanpa composite index manual** untuk:
- Query dengan **1 klausa `where("field", "==", value)`** tanpa `orderBy()` lintas field, atau
- Query dengan **klausa equality murni (`==`)** yang pengurutan (`sort`) dan pemfilteran sekundernya dilakukan di **memori klien (JavaScript/TypeScript)**, sekaligus tetap mematuhi `firestore.rules` (mis. menyertakan `where("patientId", "==", uid)` untuk query milik pasien).

### Tabel Rancangan Query per Fitur

| Fitur & Role | Koleksi | Query Firestore (`where`) | Filter & Sort di Sisi Klien (In-Memory) | Butuh Composite Index? |
| :--- | :--- | :--- | :--- | :---: |
| **Profil Pengguna** (Semua) | `users/{uid}` | `doc(db, "users", uid)` | - | Tidak |
| **Daftar Poli Aktif** (Pasien/Admin) | `clinics` | `collection(db, "clinics")` | Filter `isActive === true` (Pasien), sort `code` / `name` | Tidak |
| **Jadwal Dokter** (Pasien/Admin) | `doctor_schedules` | `where("clinicId", "==", selectedClinicId)` (atau semua untuk Admin) | Filter `isActive === true` & `dayOfWeek`, sort `startTime` | Tidak |
| **Nomor Antrian Baru** (Pasien) | `queue_counters/{clinicId}_{YYYY-MM-DD}` | `runTransaction()` pada dokumen ID deterministik | Format nomor: `${clinicCode}-${String(next).padStart(3, "0")}` | Tidak |
| **Antrian Aktif Pasien** (Pasien) | `queues` | `where("patientId", "==", uid)` (`onSnapshot`) | Filter `visitDate === today` & status aktif, sort `createdAt` desc | Tidak |
| **Jadwal Obat Hari Ini** (Pasien) | `medication_logs` | `where("patientId", "==", uid)` (`onSnapshot`) | Filter `scheduledDate === today`, sort `scheduledTime` asc (`"07:00"` -> `"19:00"`) | Tidak |
| **Sinkronisasi Notifikasi Obat** (Pasien) | `medication_logs` | Memakai hasil snapshot `where("patientId", "==", uid)` | Filter `status === "pending"` & waktu >= sekarang | Tidak |
| **Riwayat Diagnosis** (Pasien) | `medical_records` | `where("patientId", "==", uid)` | Sort `visitDate` / `createdAt` desc | Tidak |
| **Riwayat Resep** (Pasien) | `prescriptions` | `where("patientId", "==", uid)` | Map berdasarkan `medicalRecordId`, sort `createdAt` desc | Tidak |
| **Antrian Hari Ini** (Dokter) | `queues` | `where("doctorId", "==", uid)` (`onSnapshot`) | Filter `visitDate === today` & `status` (`waiting`, `called`, `in_progress`, `completed`), sort `queueNumber` asc | Tidak |
| **Profil & Alergi Pasien Saat Periksa** (Dokter) | `users/{patientId}` | `getDoc(doc(db, "users", patientId))` | Tampilkan banner merah jika `allergies` tidak kosong | Tidak |
| **Dashboard & Tabel Antrian** (Admin) | `queues` | `where("visitDate", "==", selectedDate)` (`onSnapshot`) | Hitung KPI per status & per poli; filter dropdown `clinicId` & `status`; sort `queueNumber` asc | Tidak |
| **Manajemen Pengguna** (Admin) | `users` | `collection(db, "users")` | Filter tab `role` (`doctor` / `patient` / `admin`), sort `fullName` asc | Tidak |

> **Catatan Keamanan Query**: Seluruh query pasien selalu menyertakan `where("patientId", "==", uid)` dan query antrian dokter menyertakan `where("doctorId", "==", uid)`, sehingga cocok 100% dengan validasi `resource.data.patientId == request.auth.uid` pada `firestore.rules`.

---

## 5. Detail Alur Kritis

### A. Simulasi BPJS (Non-Integrasi)
- Default `insuranceType` / `paymentMethod` adalah `"umum"`.
- Jika pengguna mengaktifkan toggle **Simulasi BPJS**:
  - Wajib mengisi `bpjsNumber` tepat **13 digit angka** (`/^\d{13}$/`).
  - Menyimpan `paymentMethod: "bpjs_simulasi"` dan `bpjsSimulationStatus: "valid"`.
  - Selalu merender badge peringatan visual: **"Mode Simulasi BPJS - Non-Integrasi"**.

### B. Preset Jam Obat & Simpan Atomik (`writeBatch`) oleh Dokter
- Saat dokter memilih `frequencyPerDay`, jam otomatis terisi namun setiap slot jam tetap dapat diedit manual (`HH:mm`):
  - `1x sehari` → `["08:00"]`
  - `2x sehari` → `["07:00", "19:00"]`
  - `3x sehari` → `["07:00", "13:00", "19:00"]`
  - `4x sehari` → `["06:00", "12:00", "18:00", "22:00"]`
- Ketika dokter menekan **"Simpan Pemeriksaan & Terbitkan Resep"**, fungsi `submitExaminationBatch()` membuat satu `writeBatch(db)`:
  1. `batch.set(medicalRecordRef, ...)` → koleksi `medical_records`
  2. `batch.set(prescriptionRef, ...)` (jika ada item obat) → koleksi `prescriptions`
  3. Loop setiap item obat untuk `d = 0 ... durationDays - 1` dan setiap `time` di `scheduleTimes`:
     - `batch.set(logRef, { ..., scheduledDate: addDays(startDate, d), scheduledTime: time, status: "pending", takenAt: null })` → koleksi `medication_logs`
  4. `batch.update(queueRef, { status: "completed", updatedAt: serverTimestamp() })` → koleksi `queues`
  5. `await batch.commit()` (dilengkapi validasi batas aman < 500 dokumen per batch Firestore).

### C. Pengingat Lokal `expo-notifications`
- Meminta izin notifikasi dan membuat Android Notification Channel (`meditrack-medication`, prioritas `MAX`, suara & getar aktif).
- Setiap kali daftar `medication_logs` pasien berubah:
  - Membatalkan jadwal notifikasi obat sebelumnya (`cancelAllScheduledNotificationsAsync`) lalu menjadwalkan ulang seluruh item berstatus `pending` yang waktu jadwalnya (`scheduledDate` + `scheduledTime`) masih di masa depan.
  - Isi notifikasi: `"Waktunya Minum Obat: [medicineName] [dosage] ([Sebelum Makan / Sesudah Makan / Bersama Makan])"`.
- Tombol **"Tes Pengingat (5 detik)"** menjadwalkan notifikasi contoh dengan `seconds: 5` untuk kemudahan demonstrasi saat presentasi.

---

## 6. Urutan Kerja (Roadmap Eksekusi)

1. **Tahap 1 — Perencanaan (`IMPLEMENTATION_PLAN.md`)** *(Tahap Saat Ini — Menunggu Persetujuan)*
   - Menyusun rencana arsitektur, struktur folder, daftar paket, desain query tanpa composite index, dan alur transaksi.
2. **Tahap 2 — Setup Firebase, Tipe Data & Security Rules**
   - Membuat `firestore.rules` di root proyek dengan validasi role (`patient`, `doctor`, `admin`) dan kepemilikan dokumen.
   - Menyiapkan `.env.example` untuk `/web-admin` (`NEXT_PUBLIC_FIREBASE_*`) dan `/mobile` (`EXPO_PUBLIC_FIREBASE_*`).
   - Menyiapkan modul inisialisasi Firebase modular dan file tipe data `meditrack.ts` yang identik di kedua aplikasi.
3. **Tahap 3 — Pembangunan Web Admin (`/web-admin`)**
   - Inisialisasi proyek Next.js (App Router, TypeScript, Tailwind CSS, komponen `shadcn/ui`).
   - Implementasi autentikasi Admin (+ helper setup admin awal untuk development).
   - Implementasi Dashboard KPI Real-Time & ringkasan per poli.
   - Implementasi Manajemen Antrian Real-Time (`onSnapshot`, filter poli/status, aksi cepat `Panggil`, `Mulai Periksa`, `Selesai`, `Batalkan`, badge `Umum` / `Simulasi BPJS`).
   - Implementasi Master Data: CRUD `clinics`, CRUD `doctor_schedules`, manajemen `users` (Dokter & Pasien).
   - Implementasi halaman **"Generate Data Demo"** sekali klik (3 poli: Poli Umum `UM`, Poli Gigi `GG`, Poli Penyakit Dalam `PD`; akun & jadwal dokter; akun pasien; contoh antrian; contoh rekam medis, resep, dan `medication_logs` hari ini).
4. **Tahap 4 — Pembangunan Mobile App (`/mobile`)**
   - Inisialisasi proyek Expo + Expo Router dengan TypeScript dan persistensi `AsyncStorage`.
   - Implementasi Login, Registrasi Pasien (opsi Simulasi BPJS 13 digit), dan Role-Based Routing otomatis (`(patient)` vs `(doctor)`).
   - Implementasi Fitur Pasien: Ambil Antrian (`runTransaction`), Pantau Antrian Real-Time (`onSnapshot`), Dashboard Jadwal Minum Obat Hari Ini + checklist `"Sudah Diminum"` + persentase kepatuhan harian, Riwayat Diagnosis & Resep, serta penjadwalan `expo-notifications` + tombol `"Tes Pengingat (5 detik)"`.
   - Implementasi Fitur Dokter: Daftar Antrian Hari Ini Real-Time, Form Pemeriksaan dengan peringatan alergi pasien, form resep multi-obat dinamis dengan preset jam otomatis (1x–4x), dan penyimpanan atomik via `writeBatch()`.
5. **Tahap 5 — Dokumentasi & Verifikasi Akhir (`README.md`)**
   - Menyusun `README.md` lengkap di root proyek berisi panduan setup Firebase Console (Auth Email/Password, Firestore Database, pemasangan `firestore.rules`), konfigurasi `.env`, cara menjalankan `/web-admin` dan `/mobile` (Expo Go), serta akun demo untuk pengujian.
