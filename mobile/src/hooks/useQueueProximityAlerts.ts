import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/services/firebase";
import {
  notifyQueueApproaching,
  notifyQueueCalledNow,
} from "@/services/notificationService";
import { extractQueueSequence, formatLocalDate } from "@/utils/date";
import type { QueueCounter, QueueItem } from "@/types/meditrack";

/**
 * Memantau dokumen queue_counters/{clinicId}_{today} secara real-time untuk seluruh antrian
 * aktif pasien hari ini. Jika selisih antrian <= 3 pasien lagi (misal no 90 saat panggilan di 87),
 * otomatis mengirimkan notifikasi lokal agar pasien segera menuju Rumah Sakit.
 */
export function useQueueProximityAlerts(queues: QueueItem[]) {
  const today = formatLocalDate();
  const [countersByClinic, setCountersByClinic] = useState<
    Record<string, QueueCounter>
  >({});

  // Ambil daftar clinicId unik untuk antrian aktif hari ini
  const activeClinicIdsKey = useMemo(() => {
    const ids = Array.from(
      new Set(
        queues
          .filter(
            (q) =>
              q.visitDate === today &&
              (q.status === "waiting" || q.status === "called")
          )
          .map((q) => q.clinicId)
      )
    ).sort();
    return ids.join(",");
  }, [queues, today]);

  useEffect(() => {
    if (!activeClinicIdsKey) {
      setCountersByClinic({});
      return;
    }

    const clinicIds = activeClinicIdsKey.split(",").filter(Boolean);
    const unsubs = clinicIds.map((clinicId) => {
      const counterId = `${clinicId}_${today}`;
      return onSnapshot(
        doc(db, "queue_counters", counterId),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as QueueCounter;
            setCountersByClinic((prev) => ({
              ...prev,
              [clinicId]: data,
            }));
          }
        },
        (err) => {
          if (err.code !== "permission-denied") {
            console.warn("queue_counters listener error:", err.message);
          }
        }
      );
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [activeClinicIdsKey, today]);

  // Evaluasi pemicu notifikasi setiap kali antrian atau posisi panggilan berubah
  useEffect(() => {
    const activeToday = queues.filter(
      (q) =>
        q.visitDate === today &&
        (q.status === "waiting" || q.status === "called")
    );

    for (const q of activeToday) {
      if (q.status === "called") {
        notifyQueueCalledNow({
          queueId: q.id,
          queueNumber: q.queueNumber,
          clinicName: q.clinicName,
          doctorName: q.doctorName,
        }).catch(() => {});
        continue;
      }

      if (q.status === "waiting") {
        const counter = countersByClinic[q.clinicId];
        const calledNum = Number(counter?.currentCalledNumber || 0);
        const myNum = extractQueueSequence(q.queueNumber);
        const remaining = myNum - calledNum;

        if (calledNum > 0 && remaining > 0 && remaining <= 3) {
          notifyQueueApproaching({
            queueId: q.id,
            queueNumber: q.queueNumber,
            clinicName: q.clinicName,
            currentCalledQueue:
              counter?.currentCalledQueue ||
              `${q.queueNumber.split("-")[0]}-${String(calledNum).padStart(
                3,
                "0"
              )}`,
            remaining,
          }).catch(() => {});
        }
      }
    }
  }, [queues, countersByClinic, today]);

  return { countersByClinic };
}
