import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import {
  scheduleDemoNotificationIn5Seconds,
  syncPendingMedicationNotifications,
} from "@/services/notificationService";
import {
  extractQueueSequence,
  formatLocalDate,
  formatReadableDate,
  toMillis,
} from "@/utils/date";
import { useQueueProximityAlerts } from "@/hooks/useQueueProximityAlerts";
import type { MedicationLog, QueueItem } from "@/types/meditrack";
import { QueueStatusCard } from "@/components/QueueStatusCard";
import { MedicationItemCard } from "@/components/MedicationItemCard";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";
import { createResponsiveStyles } from "@/utils/responsive";

export default function PatientDashboardScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const today = formatLocalDate();

  const [todayQueues, setTodayQueues] = useState<QueueItem[]>([]);
  const [allMedLogs, setAllMedLogs] = useState<MedicationLog[]>([]);
  const [updatingLogId, setUpdatingLogId] = useState<string | null>(null);
  const [scheduledNotifCount, setScheduledNotifCount] = useState<number>(0);
  const lastNotifSignature = useRef<string>("");
  const { countersByClinic } = useQueueProximityAlerts(todayQueues);

  useEffect(() => {
    if (!profile?.uid) return;

    // 1. Real-time antrian pasien (1 field equality -> bebas error composite index)
    const qQueues = query(
      collection(db, "queues"),
      where("patientId", "==", profile.uid)
    );
    const unsubQueues = onSnapshot(
      qQueues,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Omit<QueueItem, "id">), id: d.id }))
          .filter((q) => q.visitDate === today && q.status !== "cancelled")
          .sort((a, b) => {
            const timeDiff = toMillis(b.createdAt) - toMillis(a.createdAt);
            if (timeDiff !== 0) return timeDiff;
            return b.queueNumber.localeCompare(a.queueNumber);
          });
        setTodayQueues(list);
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("queues listener error:", err.message);
        }
      }
    );

    // 2. Real-time medication_logs pasien (urutkan berdasarkan scheduledTime di sisi klien)
    const qLogs = query(
      collection(db, "medication_logs"),
      where("patientId", "==", profile.uid)
    );
    const unsubLogs = onSnapshot(
      qLogs,
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<MedicationLog, "id">),
          id: d.id,
        }));
        setAllMedLogs(list);
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("medication_logs listener error:", err.message);
        }
      }
    );

    return () => {
      unsubQueues();
      unsubLogs();
    };
  }, [profile?.uid, today]);

  // Jadwal minum obat khusus hari ini, diurutkan berdasarkan scheduledTime di sisi klien
  const todayMedLogs = useMemo(() => {
    return allMedLogs
      .filter((log) => log.scheduledDate === today)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  }, [allMedLogs, today]);

  // Jika jadwal mulai besok / tanggal mendatang, tetap tampilkan agar pasien tahu resepnya sudah masuk
  const upcomingMedLogs = useMemo(() => {
    return allMedLogs
      .filter((log) => log.scheduledDate > today && log.status === "pending")
      .sort((a, b) => {
        const dCmp = a.scheduledDate.localeCompare(b.scheduledDate);
        if (dCmp !== 0) return dCmp;
        return a.scheduledTime.localeCompare(b.scheduledTime);
      })
      .slice(0, 6);
  }, [allMedLogs, today]);

  // Sinkronisasi otomatis penjadwalan notifikasi lokal untuk item berstatus pending
  useEffect(() => {
    const signature = allMedLogs
      .filter((l) => l.status === "pending")
      .map((l) => `${l.id}:${l.scheduledDate}:${l.scheduledTime}`)
      .sort()
      .join("|");

    if (signature === lastNotifSignature.current) return;
    lastNotifSignature.current = signature;

    syncPendingMedicationNotifications(allMedLogs)
      .then((count) => setScheduledNotifCount(count))
      .catch(() => {});
  }, [allMedLogs]);

  // Hitung persentase kepatuhan minum obat harian
  const adherenceStats = useMemo(() => {
    const total = todayMedLogs.length;
    const taken = todayMedLogs.filter((l) => l.status === "taken").length;
    const percentage = total > 0 ? Math.round((taken / total) * 100) : 0;
    return { total, taken, percentage };
  }, [todayMedLogs]);

  const handleMarkTaken = async (log: MedicationLog) => {
    setUpdatingLogId(log.id);
    try {
      await updateDoc(doc(db, "medication_logs", log.id), {
        status: "taken",
        takenAt: serverTimestamp(),
      });
    } catch (err: unknown) {
      Alert.alert(
        "Gagal Memperbarui",
        err instanceof Error ? err.message : "Coba ulangi beberapa saat lagi."
      );
    } finally {
      setUpdatingLogId(null);
    }
  };

  const handleTestReminder5Sec = async () => {
    const sample = todayMedLogs.find((l) => l.status === "pending") || todayMedLogs[0];
    const ok = await scheduleDemoNotificationIn5Seconds(sample);
    if (ok) {
      Alert.alert(
        "Pengingat Dijadwalkan (5 Detik)",
        "Notifikasi pengingat minum obat akan muncul dalam 5 detik."
      );
    } else {
      Alert.alert(
        "Izin Notifikasi Diperlukan",
        "Pastikan izin notifikasi aktif pada perangkat fisik / simulator Android & iOS (tidak didukung di web browser)."
      );
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Greeting Banner */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>
              Halo, {profile?.fullName || "Pasien"}
            </Text>
            <Text style={styles.dateSub}>
              Hari ini • {formatReadableDate(today)}
            </Text>
          </View>
          <BpjsSimulationBadge
            method={profile?.insuranceType || "umum"}
            compact
          />
        </View>

        <View style={styles.quickButtonsRow}>
          <TouchableOpacity
            style={styles.quickPrimary}
            onPress={() => router.push("/(patient)/take-queue")}
          >
            <Ionicons name="add-circle-outline" size={17} color="#ffffff" />
            <Text
              style={styles.quickPrimaryText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              Ambil Antrian
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickSecondary}
            onPress={handleTestReminder5Sec}
          >
            <Ionicons name="notifications-outline" size={17} color="#0369a1" />
            <Text
              style={styles.quickSecondaryText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
            >
              Tes Pengingat (5d)
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Kartu Status Antrian Aktif Hari Ini */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Status Antrian Hari Ini</Text>
          <TouchableOpacity onPress={() => router.push("/(patient)/queue")}>
            <Text style={styles.linkText}>Lihat Semua</Text>
          </TouchableOpacity>
        </View>

        {todayQueues.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-clear-outline" size={26} color="#94a3b8" />
            <Text style={styles.emptyTitle}>
              Tidak ada antrian aktif hari ini
            </Text>
            <Text style={styles.emptySub}>
              Ketuk &quot;Ambil Antrian&quot; untuk mendaftar ke Poliklinik & Dokter.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {todayQueues.map((q) => {
              const counter = countersByClinic[q.clinicId];
              const calledNum = Number(counter?.currentCalledNumber || 0);
              const remaining =
                calledNum > 0
                  ? extractQueueSequence(q.queueNumber) - calledNum
                  : null;
              return (
                <QueueStatusCard
                  key={q.id}
                  queue={q}
                  currentCalledQueue={counter?.currentCalledQueue || null}
                  remainingAhead={remaining}
                />
              );
            })}
          </View>
        )}
      </View>

      {/* Kepatuhan & Jadwal Minum Obat Hari Ini */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Jadwal Minum Obat Hari Ini</Text>
          <TouchableOpacity onPress={() => router.push("/(patient)/history")}>
            <Text style={styles.linkText}>Riwayat Resep</Text>
          </TouchableOpacity>
        </View>

        {/* Adherence Progress Card */}
        <View style={styles.adherenceCard}>
          <View style={styles.adherenceRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.adherenceLabel}>
                Kepatuhan Minum Obat Harian
              </Text>
              <Text style={styles.adherenceSub}>
                {adherenceStats.taken} dari {adherenceStats.total} jadwal obat
                hari ini selesai diminum
              </Text>
            </View>
            <Text
              style={styles.adherencePercent}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {adherenceStats.percentage}%
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${adherenceStats.percentage}%` },
              ]}
            />
          </View>

          <Text style={styles.notifHint}>
            Pengingat otomatis terjadwal: {scheduledNotifCount} jadwal mendatang
          </Text>
        </View>

        {todayMedLogs.length === 0 ? (
          upcomingMedLogs.length > 0 ? (
            <View style={{ gap: 8 }}>
              <View style={styles.upcomingBanner}>
                <Ionicons name="calendar-outline" size={16} color="#0369a1" />
                <Text style={styles.upcomingBannerText}>
                  Resep obat Anda dimulai pada{" "}
                  {formatReadableDate(upcomingMedLogs[0].scheduledDate)}.
                </Text>
              </View>
              {upcomingMedLogs.map((log) => (
                <MedicationItemCard
                  key={log.id}
                  log={log}
                  onMarkTaken={handleMarkTaken}
                  updating={updatingLogId === log.id}
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Ionicons name="medkit-outline" size={26} color="#94a3b8" />
              <Text style={styles.emptyTitle}>
                Belum ada jadwal minum obat hari ini
              </Text>
              <Text style={styles.emptySub}>
                Jadwal obat akan muncul otomatis setelah dokter menyelesaikan
                pemeriksaan dan menerbitkan resep.
              </Text>
            </View>
          )
        ) : (
          todayMedLogs.map((log) => (
            <MedicationItemCard
              key={log.id}
              log={log}
              onMarkTaken={handleMarkTaken}
              updating={updatingLogId === log.id}
            />
          ))
        )}
      </View>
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
    gap: 20,
  },
  heroCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#bae6fd",
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  greeting: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  dateSub: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  quickButtonsRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 10,
  },
  quickPrimary: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#0284c7",
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickPrimaryText: {
    flexShrink: 1,
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  quickSecondary: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#e0f2fe",
    borderWidth: 1,
    borderColor: "#7dd3fc",
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickSecondaryText: {
    flexShrink: 1,
    color: "#0369a1",
    fontSize: 12,
    fontWeight: "700",
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  linkText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0284c7",
  },
  adherenceCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 4,
  },
  adherenceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  adherenceLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
  },
  adherenceSub: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  adherencePercent: {
    flexShrink: 0,
    fontSize: 22,
    fontWeight: "800",
    color: "#0284c7",
    textAlign: "right",
  },
  progressTrack: {
    height: 9,
    borderRadius: 999,
    backgroundColor: "#e2e8f0",
    marginTop: 10,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#10b981",
  },
  notifHint: {
    marginTop: 8,
    fontSize: 11,
    color: "#64748b",
  },
  upcomingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#e0f2fe",
    borderColor: "#7dd3fc",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  upcomingBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    color: "#0369a1",
  },
  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  emptyTitle: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "700",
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
