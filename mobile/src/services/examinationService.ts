import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/services/firebase";
import { addDaysToDateString } from "@/utils/date";
import type { PrescriptionItem, QueueItem } from "@/types/meditrack";

export interface SubmitExaminationParams {
  queue: QueueItem;
  chiefComplaint: string;
  diagnosis: string;
  icd10Code?: string;
  doctorNotes: string;
  prescriptionItems: PrescriptionItem[];
}

/**
 * Menyimpan hasil pemeriksaan dokter secara atomik dalam 1 Firestore writeBatch():
 * 1. Simpan dokumen medical_records
 * 2. Simpan dokumen prescriptions
 * 3. Generate seluruh dokumen jadwal harian ke medication_logs (durationDays x scheduleTimes)
 * 4. Ubah status di queues menjadi "completed"
 */
export async function submitExaminationBatch(
  params: SubmitExaminationParams
): Promise<{
  medicalRecordId: string;
  prescriptionId: string;
  generatedLogsCount: number;
}> {
  const {
    queue,
    chiefComplaint,
    diagnosis,
    icd10Code,
    doctorNotes,
    prescriptionItems,
  } = params;

  // Hitung total operasi tulis agar tidak melewati batas 500 operasi per writeBatch Firestore
  let estimatedLogs = 0;
  for (const item of prescriptionItems) {
    estimatedLogs += item.durationDays * item.scheduleTimes.length;
  }
  if (estimatedLogs + 3 > 495) {
    throw new Error(
      `Total jadwal minum obat (${estimatedLogs} jadwal) melebihi batas satu transaksi batch (maks 495). Kurangi durasi hari atau jumlah item.`
    );
  }

  const batch = writeBatch(db);

  const medicalRecordRef = doc(collection(db, "medical_records"));
  const prescriptionRef = doc(collection(db, "prescriptions"));
  const queueRef = doc(db, "queues", queue.id);

  // 1. Dokumen medical_records
  const resolvedDoctorId = queue.doctorId || "";
  const resolvedDoctorName = queue.doctorName || "Dokter Pemeriksa";

  batch.set(medicalRecordRef, {
    queueId: queue.id,
    patientId: queue.patientId,
    patientName: queue.patientName,
    doctorId: resolvedDoctorId,
    doctorName: resolvedDoctorName,
    clinicId: queue.clinicId,
    clinicName: queue.clinicName,
    visitDate: queue.visitDate,
    chiefComplaint: chiefComplaint.trim(),
    diagnosis: diagnosis.trim(),
    icd10Code: icd10Code?.trim() || null,
    doctorNotes: doctorNotes.trim(),
    createdAt: serverTimestamp(),
  });

  // 2. Dokumen prescriptions
  const cleanSummary = icd10Code?.trim()
    ? `${diagnosis.trim()} (${icd10Code.trim()})`
    : diagnosis.trim();

  batch.set(prescriptionRef, {
    medicalRecordId: medicalRecordRef.id,
    queueId: queue.id,
    patientId: queue.patientId,
    patientName: queue.patientName,
    doctorId: resolvedDoctorId,
    doctorName: resolvedDoctorName,
    clinicId: queue.clinicId,
    clinicName: queue.clinicName,
    diagnosisSummary: cleanSummary,
    items: prescriptionItems,
    createdAt: serverTimestamp(),
  });

  // 3. Dokumen jadwal harian medication_logs (durationDays x scheduleTimes)
  let generatedLogsCount = 0;
  for (const item of prescriptionItems) {
    for (let dayOffset = 0; dayOffset < item.durationDays; dayOffset++) {
      const scheduledDate = addDaysToDateString(item.startDate, dayOffset);
      for (const scheduledTime of item.scheduleTimes) {
        const logRef = doc(collection(db, "medication_logs"));
        batch.set(logRef, {
          prescriptionId: prescriptionRef.id,
          itemId: item.itemId,
          patientId: queue.patientId,
          doctorId: resolvedDoctorId,
          doctorName: resolvedDoctorName,
          clinicName: queue.clinicName,
          medicineName: item.medicineName.trim(),
          dosage: item.dosage.trim(),
          frequencyPerDay: item.frequencyPerDay,
          mealInstruction: item.mealInstruction,
          scheduledDate,
          scheduledTime,
          status: "pending",
          takenAt: null,
        });
        generatedLogsCount++;
      }
    }
  }

  // 4. Ubah status antrian menjadi completed
  batch.update(queueRef, {
    status: "completed",
    updatedAt: serverTimestamp(),
  });

  await batch.commit();

  return {
    medicalRecordId: medicalRecordRef.id,
    prescriptionId: prescriptionRef.id,
    generatedLogsCount,
  };
}
