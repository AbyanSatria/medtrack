import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/services/firebase";
import type { InsuranceType } from "@/types/meditrack";

export interface TakeQueueParams {
  visitDate: string; // "YYYY-MM-DD"
  patientId: string;
  patientName: string;
  clinicId: string;
  clinicName: string;
  clinicCode: string; // misal "UM"
  initialComplaint: string;
  paymentMethod: InsuranceType;
  bpjsNumber: string | null;
}

/**
 * Menerbitkan nomor antrian berurutan harian secara atomik menggunakan Firestore runTransaction()
 * pada dokumen queue_counters/{clinicId}_{YYYY-MM-DD}.
 * Dokter tidak dipilih oleh pasien — akan ditetapkan oleh Admin berdasarkan ketersediaan jadwal.
 */
export async function takeOnlineQueueTransaction(
  params: TakeQueueParams
): Promise<{ queueId: string; queueNumber: string }> {
  const counterId = `${params.clinicId}_${params.visitDate}`;
  const counterRef = doc(db, "queue_counters", counterId);
  const newQueueRef = doc(collection(db, "queues"));

  const isBpjs = params.paymentMethod === "bpjs_simulasi";
  const cleanBpjs = isBpjs && params.bpjsNumber ? params.bpjsNumber.trim() : null;

  const queueNumber = await runTransaction(db, async (transaction) => {
    const counterSnap = await transaction.get(counterRef);
    const currentLast = counterSnap.exists()
      ? Number(counterSnap.data()?.lastNumber || 0)
      : 0;
    const nextNumber = currentLast + 1;
    const formattedQueueNumber = `${params.clinicCode.toUpperCase()}-${String(
      nextNumber
    ).padStart(3, "0")}`;

    transaction.set(counterRef, { lastNumber: nextNumber }, { merge: true });

    transaction.set(newQueueRef, {
      queueNumber: formattedQueueNumber,
      visitDate: params.visitDate,
      patientId: params.patientId,
      patientName: params.patientName,
      doctorId: null,
      doctorName: null,
      clinicId: params.clinicId,
      clinicName: params.clinicName,
      initialComplaint: params.initialComplaint.trim(),
      paymentMethod: params.paymentMethod,
      bpjsNumber: cleanBpjs,
      bpjsSimulationStatus: isBpjs ? "valid" : "none",
      status: "waiting",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return formattedQueueNumber;
  });

  return {
    queueId: newQueueRef.id,
    queueNumber,
  };
}

export async function cancelWaitingQueue(queueId: string): Promise<void> {
  await updateDoc(doc(db, "queues", queueId), {
    status: "cancelled",
    updatedAt: serverTimestamp(),
  });
}
