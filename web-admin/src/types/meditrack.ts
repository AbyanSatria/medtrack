import type { Timestamp, FieldValue } from "firebase/firestore";

export type UserRole = "patient" | "doctor" | "admin";

export type InsuranceType = "umum" | "bpjs_simulasi";

export type BpjsSimulationStatus = "valid" | "none";

export type QueueStatus =
  | "waiting"
  | "called"
  | "in_progress"
  | "completed"
  | "cancelled";

export type DayOfWeek =
  | "Senin"
  | "Selasa"
  | "Rabu"
  | "Kamis"
  | "Jumat"
  | "Sabtu"
  | "Minggu";

export type MealInstruction = "before_meal" | "after_meal" | "with_meal";

export type MedicationLogStatus = "pending" | "taken" | "missed";

export type FirestoreTime = Timestamp | FieldValue | string | null;

// 1. users/{uid}
export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  nik: string;
  phone: string;
  dateOfBirth: string; // "YYYY-MM-DD"
  allergies: string[];
  insuranceType: InsuranceType;
  bpjsNumber: string | null;
  specialization?: string | null; // khusus dokter
  clinicId?: string | null;       // khusus dokter
  clinicName?: string | null;     // khusus dokter
  createdAt: FirestoreTime;
}

// 2. clinics/{clinicId}
export interface Clinic {
  id: string;
  name: string;     // contoh: "Poli Umum", "Poli Gigi", "Poli Penyakit Dalam"
  code: string;     // contoh: "UM", "GG", "PD"
  isActive: boolean;
}

// 3. doctor_schedules/{scheduleId}
export interface DoctorSchedule {
  id: string;
  doctorId: string;
  doctorName: string;
  clinicId: string;
  clinicName: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  isActive: boolean;
}

// 4. queue_counters/{clinicId_YYYY-MM-DD}
export interface QueueCounter {
  lastNumber: number;
  currentCalledNumber?: number | null;
  currentCalledQueue?: string | null;
  currentDoctorName?: string | null;
  updatedAt?: FirestoreTime;
}

// 5. queues/{queueId}
export interface QueueItem {
  id: string;
  queueNumber: string; // contoh: "UM-001"
  visitDate: string;   // "YYYY-MM-DD"
  patientId: string;
  patientName: string;
  doctorId: string | null;   // ditetapkan oleh Admin berdasarkan ketersediaan jadwal
  doctorName: string | null; // ditetapkan oleh Admin berdasarkan ketersediaan jadwal
  clinicId: string;
  clinicName: string;
  initialComplaint?: string | null; // keluhan awal yang diisi pasien saat daftar antrian
  paymentMethod: InsuranceType;
  bpjsNumber: string | null;
  bpjsSimulationStatus: BpjsSimulationStatus;
  status: QueueStatus;
  createdAt: FirestoreTime;
  updatedAt: FirestoreTime;
}

// 6. medical_records/{recordId}
export interface MedicalRecord {
  id: string;
  queueId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  clinicId?: string;
  clinicName: string;
  visitDate: string; // "YYYY-MM-DD"
  chiefComplaint: string;
  diagnosis: string;
  icd10Code?: string | null;
  doctorNotes: string;
  createdAt: FirestoreTime;
}

// 7. prescriptions/{prescriptionId}
export interface PrescriptionItem {
  itemId: string; // UUID
  medicineName: string;
  dosage: string; // contoh: "500 mg"
  frequencyPerDay: number; // 1 - 4
  mealInstruction: MealInstruction;
  scheduleTimes: string[]; // contoh: ["07:00", "13:00", "19:00"]
  durationDays: number;
  startDate: string; // "YYYY-MM-DD"
  notes: string;
}

export interface Prescription {
  id: string;
  medicalRecordId: string;
  queueId: string;
  patientId: string;
  patientName?: string;
  doctorId: string;
  doctorName: string;
  clinicId?: string;
  clinicName?: string;
  diagnosisSummary: string;
  createdAt: FirestoreTime;
  items: PrescriptionItem[];
}

// 8. medication_logs/{logId}
export interface MedicationLog {
  id: string;
  prescriptionId: string;
  itemId: string;
  patientId: string;
  doctorId?: string;
  doctorName?: string;
  clinicName?: string;
  medicineName: string;
  dosage: string;
  frequencyPerDay: number;
  mealInstruction: MealInstruction;
  scheduledDate: string; // "YYYY-MM-DD"
  scheduledTime: string; // "HH:mm"
  status: MedicationLogStatus;
  takenAt: FirestoreTime;
}

export const DAYS_OF_WEEK: DayOfWeek[] = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

export const MEAL_INSTRUCTION_LABELS: Record<MealInstruction, string> = {
  before_meal: "Sebelum Makan",
  after_meal: "Sesudah Makan",
  with_meal: "Bersama Makan",
};

export const QUEUE_STATUS_LABELS: Record<QueueStatus, string> = {
  waiting: "Menunggu",
  called: "Dipanggil",
  in_progress: "Sedang Diperiksa",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const FREQUENCY_TIME_PRESETS: Record<number, string[]> = {
  1: ["08:00"],
  2: ["07:00", "19:00"],
  3: ["07:00", "13:00", "19:00"],
  4: ["06:00", "12:00", "18:00", "22:00"],
};
