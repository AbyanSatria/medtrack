import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import { cancelWaitingQueue } from "@/services/queueService";
import { extractQueueSequence, formatLocalDate, toMillis } from "@/utils/date";
import { useQueueProximityAlerts } from "@/hooks/useQueueProximityAlerts";
import type { QueueItem } from "@/types/meditrack";
import { QueueStatusCard } from "@/components/QueueStatusCard";
import { createResponsiveStyles } from "@/utils/responsive";

export default function PatientQueueListScreen() {
  const { profile } = useAuth();
  const [myQueues, setMyQueues] = useState<QueueItem[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const today = formatLocalDate();
  const { countersByClinic } = useQueueProximityAlerts(myQueues);

  useEffect(() => {
    if (!profile?.uid) return;
    const q = query(
      collection(db, "queues"),
      where("patientId", "==", profile.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Omit<QueueItem, "id">), id: d.id }))
          // Antrian terbaru selalu di paling atas
          .sort((a, b) => {
            const timeDiff = toMillis(b.createdAt) - toMillis(a.createdAt);
            if (timeDiff !== 0) return timeDiff;
            const dCmp = b.visitDate.localeCompare(a.visitDate);
            if (dCmp !== 0) return dCmp;
            return b.queueNumber.localeCompare(a.queueNumber);
          });
        setMyQueues(list);
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("patient queues listener error:", err.message);
        }
      }
    );
    return () => unsub();
  }, [profile?.uid]);

  const handleCancelQueue = (queueId: string) => {
    Alert.alert(
      "Batalkan Antrian?",
      "Apakah Anda yakin ingin membatalkan antrian ini?",
      [
        { text: "Tidak", style: "cancel" },
        {
          text: "Ya, Batalkan",
          style: "destructive",
          onPress: async () => {
            setCancellingId(queueId);
            try {
              await cancelWaitingQueue(queueId);
            } catch {
              Alert.alert("Gagal", "Tidak dapat membatalkan antrian.");
            } finally {
              setCancellingId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>
        Daftar & Status Antrian Saya ({myQueues.length})
      </Text>

      {myQueues.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="ticket-outline" size={30} color="#94a3b8" />
          <Text style={styles.emptyTitle}>Belum Ada Riwayat Antrian</Text>
          <Text style={styles.emptySub}>
            Gunakan tombol &quot;Ambil Antrian&quot; pada halaman Beranda untuk
            mendaftar antrian baru.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {myQueues.map((q) => {
            const isQueueToday = q.visitDate === today;
            const counter = isQueueToday ? countersByClinic[q.clinicId] : undefined;
            const calledNum = Number(counter?.currentCalledNumber || 0);
            const remaining =
              isQueueToday && calledNum > 0
                ? extractQueueSequence(q.queueNumber) - calledNum
                : null;

            return (
              <QueueStatusCard
                key={q.id}
                queue={q}
                onCancel={handleCancelQueue}
                cancelling={cancellingId === q.id}
                currentCalledQueue={
                  isQueueToday ? counter?.currentCalledQueue || null : null
                }
                remainingAhead={remaining}
              />
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = createResponsiveStyles({
  screen: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  emptyTitle: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "800",
    color: "#334155",
  },
  emptySub: {
    marginTop: 4,
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
});
