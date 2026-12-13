import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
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
import { formatLocalDate, formatReadableDate } from "@/utils/date";
import {
  QUEUE_STATUS_LABELS,
  type QueueItem,
  type QueueStatus,
} from "@/types/meditrack";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";

type FilterTab = "all" | "waiting" | "called" | "in_progress" | "completed";

export default function DoctorQueueDashboardScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const today = formatLocalDate();

  const [todayQueues, setTodayQueues] = useState<QueueItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<FilterTab>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!profile?.uid) return;

    // Query 1 field equality ("doctorId") -> tanpa composite index manual
    const q = query(
      collection(db, "queues"),
      where("doctorId", "==", profile.uid)
    );

    const unsub = onSnapshot(q, (snap) => {
      const allowed: QueueStatus[] = [
        "waiting",
        "called",
        "in_progress",
        "completed",
      ];
      const list = snap.docs
        .map((d) => ({ ...(d.data() as Omit<QueueItem, "id">), id: d.id }))
        .filter((item) => item.visitDate === today && allowed.includes(item.status))
        .sort((a, b) => a.queueNumber.localeCompare(b.queueNumber));
      setTodayQueues(list);
    });

    return () => unsub();
  }, [profile?.uid, today]);

  const filteredQueues = useMemo(() => {
    if (statusFilter === "all") return todayQueues;
    return todayQueues.filter((q) => q.status === statusFilter);
  }, [todayQueues, statusFilter]);

  const stats = useMemo(() => {
    return {
      waiting: todayQueues.filter(
        (q) => q.status === "waiting" || q.status === "called"
      ).length,
      inProgress: todayQueues.filter((q) => q.status === "in_progress").length,
      completed: todayQueues.filter((q) => q.status === "completed").length,
    };
  }, [todayQueues]);

  const handleCallPatient = async (q: QueueItem) => {
    setUpdatingId(q.id);
    try {
      await updateDoc(doc(db, "queues", q.id), {
        status: "called",
        updatedAt: serverTimestamp(),
      });
    } catch (err: unknown) {
      Alert.alert(
        "Gagal Memanggil",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenExamine = async (q: QueueItem) => {
    if (q.status === "waiting" || q.status === "called") {
      try {
        await updateDoc(doc(db, "queues", q.id), {
          status: "in_progress",
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Lanjutkan navigasi meskipun gagal update status awal
      }
    }
    router.push(`/(doctor)/examine/${q.id}`);
  };

  const filterChips: Array<{ key: FilterTab; label: string }> = [
    { key: "all", label: `Semua (${todayQueues.length})` },
    { key: "waiting", label: "Menunggu" },
    { key: "called", label: "Dipanggil" },
    { key: "in_progress", label: "Diperiksa" },
    { key: "completed", label: "Selesai" },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Header Profil Dokter & Poliklinik */}
      <View style={styles.docBanner}>
        <View style={{ flex: 1 }}>
          <Text style={styles.docName}>{profile?.fullName || "Dokter"}</Text>
          <Text style={styles.docClinic}>
            {profile?.clinicName || "Poliklinik"} •{" "}
            {profile?.specialization || "Dokter Pemeriksa"}
          </Text>
          <Text style={styles.dateText}>{formatReadableDate(today)}</Text>
        </View>
        <TouchableOpacity
          style={styles.profileBtn}
          onPress={() => router.push("/(doctor)/profile")}
        >
          <Ionicons name="person-circle-outline" size={24} color="#0284c7" />
          <Text style={styles.profileBtnText}>Profil</Text>
        </TouchableOpacity>
      </View>

      {/* Ringkasan Angka */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { backgroundColor: "#fef3c7" }]}>
          <Text style={[styles.kpiNum, { color: "#b45309" }]}>
            {stats.waiting}
          </Text>
          <Text style={styles.kpiLabel}>Tunggu/Panggil</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: "#e0e7ff" }]}>
          <Text style={[styles.kpiNum, { color: "#3730a3" }]}>
            {stats.inProgress}
          </Text>
          <Text style={styles.kpiLabel}>Diperiksa</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: "#dcfce7" }]}>
          <Text style={[styles.kpiNum, { color: "#15803d" }]}>
            {stats.completed}
          </Text>
          <Text style={styles.kpiLabel}>Selesai</Text>
        </View>
      </View>

      {/* Filter Status */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {filterChips.map((chip) => {
          const active = statusFilter === chip.key;
          return (
            <TouchableOpacity
              key={chip.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setStatusFilter(chip.key)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}
              >
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Daftar Antrian Pasien */}
      {filteredQueues.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="people-outline" size={30} color="#94a3b8" />
          <Text style={styles.emptyTitle}>
            Tidak ada antrian pasien untuk filter ini
          </Text>
          <Text style={styles.emptySub}>
            Daftar pasien yang mendaftar ke jadwal Anda hari ini akan muncul
            secara real-time di sini.
          </Text>
        </View>
      ) : (
        filteredQueues.map((q) => {
          const isCompleted = q.status === "completed";
          return (
            <View key={q.id} style={styles.queueCard}>
              <View style={styles.cardTop}>
                <View>
                  <Text style={styles.queueNumber}>{q.queueNumber}</Text>
                  <Text style={styles.patientName}>{q.patientName}</Text>
                  <Text style={styles.clinicMeta}>{q.clinicName}</Text>
                </View>
                <View style={styles.statusTag}>
                  <Text style={styles.statusTagText}>
                    {QUEUE_STATUS_LABELS[q.status]}
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 10 }}>
                <BpjsSimulationBadge
                  method={q.paymentMethod}
                  bpjsNumber={q.bpjsNumber}
                />
              </View>

              {!isCompleted ? (
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={styles.callBtn}
                    onPress={() => handleCallPatient(q)}
                    disabled={updatingId === q.id}
                  >
                    <Ionicons
                      name="megaphone-outline"
                      size={16}
                      color="#0369a1"
                    />
                    <Text style={styles.callBtnText}>Panggil</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.examineBtn}
                    onPress={() => handleOpenExamine(q)}
                  >
                    <Ionicons name="medkit-outline" size={16} color="#ffffff" />
                    <Text style={styles.examineBtnText}>
                      Periksa & Buat Resep
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.doneBanner}>
                  <Ionicons name="checkmark-done" size={16} color="#15803d" />
                  <Text style={styles.doneText}>
                    Pemeriksaan & Resep Selesai Disimpan
                  </Text>
                </View>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  docBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#bae6fd",
    gap: 10,
  },
  docName: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0f172a",
  },
  docClinic: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0284c7",
    marginTop: 2,
  },
  dateText: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  profileBtn: {
    alignItems: "center",
    backgroundColor: "#f0f9ff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#bae6fd",
  },
  profileBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0284c7",
    marginTop: 2,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiBox: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  kpiNum: {
    fontSize: 22,
    fontWeight: "800",
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
    marginTop: 2,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  filterChipActive: {
    backgroundColor: "#0284c7",
    borderColor: "#0284c7",
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  filterChipTextActive: {
    color: "#ffffff",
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
  queueCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  queueNumber: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0284c7",
  },
  patientName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  clinicMeta: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  statusTag: {
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusTagText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  actionsRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 10,
  },
  callBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#e0f2fe",
    borderWidth: 1,
    borderColor: "#7dd3fc",
    paddingVertical: 11,
    borderRadius: 10,
  },
  callBtnText: {
    color: "#0369a1",
    fontSize: 13,
    fontWeight: "800",
  },
  examineBtn: {
    flex: 1.7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#0284c7",
    paddingVertical: 11,
    borderRadius: 10,
  },
  examineBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  doneBanner: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#dcfce7",
    padding: 10,
    borderRadius: 10,
  },
  doneText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#15803d",
  },
});
