import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { db, getSecondaryAuth } from "@/lib/firebase";
import { addDaysToDateString, formatLocalDate } from "@/lib/date";
import {
  DAYS_OF_WEEK,
  type Clinic,
  type PrescriptionItem,
  type UserProfile,
} from "@/types/meditrack";

export const DEMO_DEFAULT_PASSWORD = "Demo1234!";

export interface SeedResultSummary {
  clinicsCount: number;
  doctorsCount: number;
  patientsCount: number;
  schedulesCount: number;
  queuesCount: number;
  medicationLogsCount: number;
  demoAccounts: Array<{
    role: string;
    name: string;
    email: string;
    password: string;
    clinic?: string;
  }>;
}

async function ensureAuthAccount(email: string, password: string): Promise<string> {
  const secondaryAuth = await getSecondaryAuth();
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      password
    );
    const uid = cred.user.uid;
    await signOut(secondaryAuth);
    return uid;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "auth/email-already-in-use") {
      const cred = await signInWithEmailAndPassword(
        secondaryAuth,
        email,
        password
      );
      const uid = cred.user.uid;
      await signOut(secondaryAuth);
      return uid;
    }
    throw err;
  }
}

export async function generateMediTrackDemoData(
  onProgress?: (step: string) => void
): Promise<SeedResultSummary> {
  const today = formatLocalDate();

  // 1. Buat / Perbarui 3 Poliklinik Utama
  onProgress?.("Menyiapkan 3 Poliklinik (Poli Umum, Poli Gigi, Poli Penyakit Dalam)...");
  const clinics: Clinic[] = [
    { id: "clinic_umum", name: "Poli Umum", code: "UM", isActive: true },
    { id: "clinic_gigi", name: "Poli Gigi", code: "GG", isActive: true },
    {
      id: "clinic_penyakit_dalam",
      name: "Poli Penyakit Dalam",
      code: "PD",
      isActive: true,
    },
  ];

  for (const clinic of clinics) {
    await setDoc(doc(db, "clinics", clinic.id), {
      name: clinic.name,
      code: clinic.code,
      isActive: clinic.isActive,
    });
  }

  // 2. Buat Akun Firebase Auth & Dokumen Firestore untuk 3 Dokter
  onProgress?.("Membuat akun Dokter beserta penugasan Poliklinik...");
  const doctorSeeds = [
    {
      email: "dr.andi@meditrack.id",
      fullName: "dr. Andi Pratama",
      nik: "3171011205880001",
      phone: "081234560001",
      dateOfBirth: "1988-05-12",
      specialization: "Dokter Umum",
      clinicId: "clinic_umum",
      clinicName: "Poli Umum",
      startTime: "08:00",
      endTime: "15:00",
    },
    {
      email: "drg.siti@meditrack.id",
      fullName: "drg. Siti Rahma",
      nik: "3171012408900002",
      phone: "081234560002",
      dateOfBirth: "1990-08-24",
      specialization: "Dokter Gigi",
      clinicId: "clinic_gigi",
      clinicName: "Poli Gigi",
      startTime: "09:00",
      endTime: "16:00",
    },
    {
      email: "dr.budi@meditrack.id",
      fullName: "dr. Budi Santoso, Sp.PD",
      nik: "3171010311830003",
      phone: "081234560003",
      dateOfBirth: "1983-11-03",
      specialization: "Spesialis Penyakit Dalam",
      clinicId: "clinic_penyakit_dalam",
      clinicName: "Poli Penyakit Dalam",
      startTime: "08:30",
      endTime: "14:30",
    },
  ];

  const createdDoctors: Array<{ uid: string } & (typeof doctorSeeds)[number]> = [];

  for (const d of doctorSeeds) {
    const uid = await ensureAuthAccount(d.email, DEMO_DEFAULT_PASSWORD);
    const profile: Omit<UserProfile, "createdAt"> & { createdAt: ReturnType<typeof serverTimestamp> } = {
      uid,
      email: d.email,
      fullName: d.fullName,
      role: "doctor",
      nik: d.nik,
      phone: d.phone,
      dateOfBirth: d.dateOfBirth,
      allergies: [],
      insuranceType: "umum",
      bpjsNumber: null,
      specialization: d.specialization,
      clinicId: d.clinicId,
      clinicName: d.clinicName,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, "users", uid), profile, { merge: true });
    createdDoctors.push({ ...d, uid });
  }

  // 3. Buat Akun Firebase Auth & Dokumen Firestore untuk 2 Pasien
  onProgress?.("Membuat akun Pasien (Umum & Simulasi BPJS + Riwayat Alergi)...");
  const patientSeeds = [
    {
      email: "rina.pasien@meditrack.id",
      fullName: "Rina Wulandari",
      nik: "3273014503960008",
      phone: "081388881111",
      dateOfBirth: "1996-03-05",
      allergies: ["Penisilin", "Amoxicillin"],
      insuranceType: "bpjs_simulasi" as const,
      bpjsNumber: "0001234567891",
    },
    {
      email: "agus.pasien@meditrack.id",
      fullName: "Agus Saputra",
      nik: "3273011907920004",
      phone: "081388882222",
      dateOfBirth: "1992-07-19",
      allergies: [],
      insuranceType: "umum" as const,
      bpjsNumber: null,
    },
  ];

  const createdPatients: Array<{ uid: string } & (typeof patientSeeds)[number]> = [];

  for (const p of patientSeeds) {
    const uid = await ensureAuthAccount(p.email, DEMO_DEFAULT_PASSWORD);
    await setDoc(
      doc(db, "users", uid),
      {
        uid,
        email: p.email,
        fullName: p.fullName,
        role: "patient",
        nik: p.nik,
        phone: p.phone,
        dateOfBirth: p.dateOfBirth,
        allergies: p.allergies,
        insuranceType: p.insuranceType,
        bpjsNumber: p.bpjsNumber,
        specialization: null,
        clinicId: null,
        clinicName: null,
        createdAt: serverTimestamp(),
      },
      { merge: true }
    );
    createdPatients.push({ ...p, uid });
  }

  // 4. Batch Simpan Jadwal Dokter, Counter Antrian, Antrian Hari Ini, Rekam Medis, Resep & Jadwal Obat
  onProgress?.("Menyimpan Jadwal Praktik, Antrian Hari Ini, Rekam Medis & Resep Obat...");
  const batch = writeBatch(db);

  let schedulesCount = 0;
  for (const docItem of createdDoctors) {
    for (const day of DAYS_OF_WEEK) {
      const schedId = `sched_${docItem.clinicId}_${day.toLowerCase()}`;
      batch.set(doc(db, "doctor_schedules", schedId), {
        doctorId: docItem.uid,
        doctorName: docItem.fullName,
        clinicId: docItem.clinicId,
        clinicName: docItem.clinicName,
        dayOfWeek: day,
        startTime: docItem.startTime,
        endTime: docItem.endTime,
        isActive: true,
      });
      schedulesCount++;
    }
  }

  const drAndi = createdDoctors[0];
  const drgSiti = createdDoctors[1];
  const drBudi = createdDoctors[2];
  const pasienRina = createdPatients[0];
  const pasienAgus = createdPatients[1];

  // Counter antrian harian
  batch.set(doc(db, "queue_counters", `clinic_umum_${today}`), { lastNumber: 3 });
  batch.set(doc(db, "queue_counters", `clinic_gigi_${today}`), { lastNumber: 1 });
  batch.set(doc(db, "queue_counters", `clinic_penyakit_dalam_${today}`), {
    lastNumber: 1,
  });

  // 5 Contoh Antrian Hari Ini (termasuk 1 antrian menunggu penetapan dokter oleh Admin)
  const demoQueues = [
    {
      id: `demo_q_um_1_${today}`,
      queueNumber: "UM-001",
      visitDate: today,
      patientId: pasienRina.uid,
      patientName: pasienRina.fullName,
      doctorId: drAndi.uid as string | null,
      doctorName: drAndi.fullName as string | null,
      clinicId: "clinic_umum",
      clinicName: "Poli Umum",
      initialComplaint:
        "Demam sejak 2 hari, nyeri tenggorokan saat menelan, dan hidung tersumbat",
      paymentMethod: "bpjs_simulasi" as const,
      bpjsNumber: pasienRina.bpjsNumber,
      bpjsSimulationStatus: "valid" as const,
      status: "completed" as const,
    },
    {
      id: `demo_q_um_2_${today}`,
      queueNumber: "UM-002",
      visitDate: today,
      patientId: pasienAgus.uid,
      patientName: pasienAgus.fullName,
      doctorId: drAndi.uid as string | null,
      doctorName: drAndi.fullName as string | null,
      clinicId: "clinic_umum",
      clinicName: "Poli Umum",
      initialComplaint:
        "Pusing berputar sejak kemarin malam disertai mual ringan",
      paymentMethod: "umum" as const,
      bpjsNumber: null,
      bpjsSimulationStatus: "none" as const,
      status: "waiting" as const,
    },
    {
      id: `demo_q_um_3_${today}`,
      queueNumber: "UM-003",
      visitDate: today,
      patientId: pasienRina.uid,
      patientName: pasienRina.fullName,
      doctorId: null,
      doctorName: null,
      clinicId: "clinic_umum",
      clinicName: "Poli Umum",
      initialComplaint:
        "Demam sejak 2 hari, nyeri tenggorokan saat menelan, dan hidung tersumbat",
      paymentMethod: "bpjs_simulasi" as const,
      bpjsNumber: pasienRina.bpjsNumber,
      bpjsSimulationStatus: "valid" as const,
      status: "waiting" as const,
    },
    {
      id: `demo_q_pd_1_${today}`,
      queueNumber: "PD-001",
      visitDate: today,
      patientId: pasienRina.uid,
      patientName: pasienRina.fullName,
      doctorId: drBudi.uid,
      doctorName: drBudi.fullName,
      clinicId: "clinic_penyakit_dalam",
      clinicName: "Poli Penyakit Dalam",
      paymentMethod: "bpjs_simulasi" as const,
      bpjsNumber: pasienRina.bpjsNumber,
      bpjsSimulationStatus: "valid" as const,
      status: "called" as const,
    },
    {
      id: `demo_q_gg_1_${today}`,
      queueNumber: "GG-001",
      visitDate: today,
      patientId: pasienAgus.uid,
      patientName: pasienAgus.fullName,
      doctorId: drgSiti.uid,
      doctorName: drgSiti.fullName,
      clinicId: "clinic_gigi",
      clinicName: "Poli Gigi",
      paymentMethod: "umum" as const,
      bpjsNumber: null,
      bpjsSimulationStatus: "none" as const,
      status: "in_progress" as const,
    },
  ];

  for (const q of demoQueues) {
    const { id, ...data } = q;
    batch.set(doc(db, "queues", id), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Contoh Rekam Medis & Resep untuk Antrian UM-001 (Pasien Rina ditangani dr. Andi Pratama - Poli Umum)
  const recordId = `demo_mr_um_1_${today}`;
  const prescriptionId = `demo_rx_um_1_${today}`;

  batch.set(doc(db, "medical_records", recordId), {
    queueId: `demo_q_um_1_${today}`,
    patientId: pasienRina.uid,
    patientName: pasienRina.fullName,
    doctorId: drAndi.uid,
    doctorName: drAndi.fullName,
    clinicId: "clinic_umum",
    clinicName: "Poli Umum",
    visitDate: today,
    chiefComplaint: "Demam sejak 2 hari, nyeri tenggorokan, dan hidung tersumbat",
    diagnosis: "Infeksi Saluran Pernapasan Akut (ISPA)",
    icd10Code: "J06.9",
    doctorNotes:
      "Hindari antibiotik golongan Penisilin karena pasien alergi. Perbanyak minum air hangat dan istirahat cukup.",
    createdAt: serverTimestamp(),
  });

  const prescriptionItems: PrescriptionItem[] = [
    {
      itemId: "item_paracetamol_500",
      medicineName: "Paracetamol",
      dosage: "500 mg",
      frequencyPerDay: 3,
      mealInstruction: "after_meal",
      scheduleTimes: ["07:00", "13:00", "19:00"],
      durationDays: 3,
      startDate: today,
      notes: "Diminum rutin sesudah makan bila demam/nyeri",
    },
    {
      itemId: "item_cetirizine_10",
      medicineName: "Cetirizine",
      dosage: "10 mg",
      frequencyPerDay: 1,
      mealInstruction: "before_meal",
      scheduleTimes: ["20:00"],
      durationDays: 3,
      startDate: today,
      notes: "Diminum malam hari sebelum tidur (dapat menyebabkan kantuk)",
    },
  ];

  batch.set(doc(db, "prescriptions", prescriptionId), {
    medicalRecordId: recordId,
    queueId: `demo_q_um_1_${today}`,
    patientId: pasienRina.uid,
    patientName: pasienRina.fullName,
    doctorId: drAndi.uid,
    doctorName: drAndi.fullName,
    clinicId: "clinic_umum",
    clinicName: "Poli Umum",
    diagnosisSummary: "Infeksi Saluran Pernapasan Akut (ISPA) (J06.9)",
    items: prescriptionItems,
    createdAt: serverTimestamp(),
  });

  let medicationLogsCount = 0;
  for (const item of prescriptionItems) {
    for (let dayIdx = 0; dayIdx < item.durationDays; dayIdx++) {
      const scheduledDate = addDaysToDateString(item.startDate, dayIdx);
      for (const time of item.scheduleTimes) {
        const cleanTime = time.replace(":", "");
        const logId = `demo_log_${prescriptionId}_${item.itemId}_${scheduledDate}_${cleanTime}`;
        const isFirstMorningTaken =
          dayIdx === 0 && item.itemId === "item_paracetamol_500" && time === "07:00";

        batch.set(doc(db, "medication_logs", logId), {
          prescriptionId,
          itemId: item.itemId,
          patientId: pasienRina.uid,
          doctorId: drAndi.uid,
          doctorName: drAndi.fullName,
          clinicName: "Poli Umum",
          medicineName: item.medicineName,
          dosage: item.dosage,
          frequencyPerDay: item.frequencyPerDay,
          mealInstruction: item.mealInstruction,
          scheduledDate,
          scheduledTime: time,
          status: isFirstMorningTaken ? "taken" : "pending",
          takenAt: isFirstMorningTaken ? serverTimestamp() : null,
        });
        medicationLogsCount++;
      }
    }
  }

  await batch.commit();

  return {
    clinicsCount: clinics.length,
    doctorsCount: createdDoctors.length,
    patientsCount: createdPatients.length,
    schedulesCount,
    queuesCount: demoQueues.length,
    medicationLogsCount,
    demoAccounts: [
      ...createdDoctors.map((d) => ({
        role: "Dokter (Mobile App)",
        name: d.fullName,
        email: d.email,
        password: DEMO_DEFAULT_PASSWORD,
        clinic: d.clinicName,
      })),
      ...createdPatients.map((p) => ({
        role:
          p.insuranceType === "bpjs_simulasi"
            ? "Pasien - Simulasi BPJS (Mobile App)"
            : "Pasien - Umum (Mobile App)",
        name: p.fullName,
        email: p.email,
        password: DEMO_DEFAULT_PASSWORD,
      })),
    ],
  };
}
