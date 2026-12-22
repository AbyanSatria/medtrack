import React, { useEffect, useMemo, useState } from "react";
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
  writeBatch,
} from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import {
  extractQueueSequence,
  formatLocalDate,
  formatReadableDate,
  toMillis,
} from "@/utils/date";
import {
  QUEUE_STATUS_LABELS,
  type QueueItem,
  type QueueStatus,
} from "@/types/meditrack";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";
import { DatePickerField } from "@/components/DatePickerField";
import { createResponsiveStyles } from "@/utils/responsive";

type MainDoctorTab = "queue_list" | "call_and_exam";
type CallSubFilter = "active" | "completed";

export default function DoctorQueueDashboardScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const today = formatLocalDate();

  const [allDoctorQueues, setAllDoctorQueues] = useState<QueueItem[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [mainTab, setMainTab] = useState<MainDoctorTab>("queue_list");
  const [callSubFilter, setCallSubFilter] = useState<CallSubFilter>("active");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const isToday = selectedDate === today;
  const isFutureDate = selectedDate > today;

  useEffect(() => {
    if (!profile?.uid) return;

    // Query 1 field equality ("doctorId") -> hanya antrian yang ditugaskan Admin ke dokter ini
    const q = query(
      collection(db, "queues"),
      where("doctorId", "==", profile.uid)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const allowed: QueueStatus[] = [
          "waiting",
          "called",
          "in_progress",
          "completed",
        ];
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Omit<QueueItem, "id">), id: d.id }))
          .filter((item) => allowed.includes(item.status))
          // Antrian terbaru diletakkan paling atas
          .sort((a, b) => {
            const timeDiff = toMillis(b.createdAt) - toMillis(a.createdAt);
            if (timeDiff !== 0) return timeDiff;
            return b.queueNumber.localeCompare(a.queueNumber);
          });
        setAllDoctorQueues(list);
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("doctor queues listener error:", err.message);
        }
      }
    );

    return () => unsub();
  }, [profile?.uid]);

  const selectedDateQueues = useMemo(
    () => allDoctorQueues.filter((q) => q.visitDate === selectedDate),
    [allDoctorQueues, selectedDate]
  );

  // Tab 1: Daftar Antrian (status === "waiting")
  const waitingList = useMemo(
    () => selectedDateQueues.filter((q) => q.status === "waiting"),
    [selectedDateQueues]
  );

  // Tab 2: Panggilan & Pemeriksaan (called & in_progress) + Selesai (completed)
  const activeCallsList = useMemo(
    () =>
      selectedDateQueues.filter(
        (q) => q.status === "called" || q.status === "in_progress"
      ),
    [selectedDateQueues]
  );

  const completedList = useMemo(
    () => selectedDateQueues.filter((q) => q.status === "completed"),
    [selectedDateQueues]
  );

  const displayedCallTabList =
    callSubFilter === "active" ? activeCallsList : completedList;

  const handleCallPatient = async (q: QueueItem) => {
    setUpdatingId(q.id);
    try {
      const batch = writeBatch(db);
      // 1. Ubah status antrian pasien menjadi "called"
      batch.update(doc(db, "queues", q.id), {
        status: "called",
        updatedAt: serverTimestamp(),
      });
      // 2. Perbarui nomor panggilan aktif poli di queue_counters agar HP Pasien antrian
      //    berikutnya (selisih <= 3 pasien) otomatis menerima notifikasi bersiap ke RS
      const counterRef = doc(db, "queue_counters", `${q.clinicId}_${q.visitDate}`);
      batch.set(
        counterRef,
        {
          currentCalledNumber: extractQueueSequence(q.queueNumber),
          currentCalledQueue: q.queueNumber,
          currentDoctorName: q.doctorName || profile?.fullName || "Dokter",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();
      setMainTab("call_and_exam");
      setCallSubFilter("active");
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
      setUpdatingId(q.id);
      try {
        await updateDoc(doc(db, "queues", q.id), {
          status: "in_progress",
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Lanjutkan navigasi ke form pemeriksaan
      } finally {
        setUpdatingId(null);
      }
    }
    router.push(`/(doctor)/examine/${q.id}`);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Header Profil Dokter & Poliklinik */}
      <View style={styles.docBanner}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.docName}>{profile?.fullName || "Dokter"}</Text>
          <Text style={styles.docClinic}>
            {profile?.clinicName || "Poliklinik"} •{" "}
            {profile?.specialization || "Dokter Pemeriksa"}
          </Text>
          <Text style={styles.dateText}>
            {isToday
              ? `Hari Ini • ${formatReadableDate(selectedDate)}`
              : formatReadableDate(selectedDate)}
          </Text>
        </View>
      </View>

      {/* Filter Tanggal Kunjungan (Default Hari Ini) */}
      <View style={styles.dateFilterCard}>
        <View style={styles.dateFilterHeader}>
          <Text style={styles.dateFilterLabel}>Tanggal Daftar Antrian</Text>
          {!isToday ? (
            <TouchableOpacity
              style={styles.backTodayBtn}
              onPress={() => setSelectedDate(today)}
            >
              <Text style={styles.backTodayText}>Kembali ke Hari Ini</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <DatePickerField
          value={selectedDate}
          onChange={setSelectedDate}
          placeholder="Pilih tanggal"
        />
        {!isToday ? (
          <View style={styles.readOnlyBanner}>
            <Ionicons name="lock-closed-outline" size={16} color="#92400e" />
            <Text style={styles.readOnlyText}>
              {isFutureDate
                ? "Mode Pratinjau Jadwal — Pemanggilan & pemeriksaan hanya aktif pada tanggal kunjungan hari ini."
                : "Mode Arsip Riwayat — Menampilkan catatan antrian pada tanggal yang sudah berlalu."}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Ringkasan Angka */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { backgroundColor: "#fef3c7" }]}>
          <Text style={[styles.kpiNum, { color: "#b45309" }]}>
            {waitingList.length}
          </Text>
          <Text style={styles.kpiLabel}>Antrian</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: "#e0f2fe" }]}>
          <Text style={[styles.kpiNum, { color: "#0369a1" }]}>
            {activeCallsList.length}
          </Text>
          <Text style={styles.kpiLabel}>Dipanggil/Periksa</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: "#dcfce7" }]}>
          <Text style={[styles.kpiNum, { color: "#15803d" }]}>
            {completedList.length}
          </Text>
          <Text style={styles.kpiLabel}>Selesai</Text>
        </View>
      </View>

      {/* Pemisahan 2 Tab Utama: Daftar Antrian vs Panggilan & Pemeriksaan */}
      <View style={styles.mainTabsRow}>
        <TouchableOpacity
          style={[
            styles.mainTabBtn,
            mainTab === "queue_list" && styles.mainTabBtnActive,
          ]}
          onPress={() => setMainTab("queue_list")}
        >
          <Ionicons
            name="list-outline"
            size={16}
            color={mainTab === "queue_list" ? "#ffffff" : "#334155"}
          />
          <Text
            style={[
              styles.mainTabText,
              mainTab === "queue_list" && styles.mainTabTextActive,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            Daftar Antrian ({waitingList.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.mainTabBtn,
            mainTab === "call_and_exam" && styles.mainTabBtnActive,
          ]}
          onPress={() => setMainTab("call_and_exam")}
        >
          <Ionicons
            name="megaphone-outline"
            size={16}
            color={mainTab === "call_and_exam" ? "#ffffff" : "#334155"}
          />
          <Text
            style={[
              styles.mainTabText,
              mainTab === "call_and_exam" && styles.mainTabTextActive,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            Panggilan ({activeCallsList.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Konten Tab 1: Daftar Antrian Menunggu */}
      {mainTab === "queue_list" ? (
        waitingList.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={30} color="#94a3b8" />
            <Text style={styles.emptyTitle}>
              Tidak ada pasien menunggu saat ini
            </Text>
            <Text style={styles.emptySub}>
              Antrian baru yang ditugaskan oleh Admin ke Anda hari ini akan
              muncul otomatis di sini (terbaru di paling atas).
            </Text>
          </View>
        ) : (
          waitingList.map((q) => (
            <View key={q.id} style={styles.queueCard}>
              <View style={styles.cardTop}>
                <View>
                  <Text style={styles.queueNumber}>{q.queueNumber}</Text>
                  <Text style={styles.patientName}>{q.patientName}</Text>
                  <Text style={styles.clinicMeta}>{q.clinicName}</Text>
                </View>
                <View style={styles.statusWaitingTag}>
                  <Text style={styles.statusWaitingText}>Menunggu</Text>
                </View>
              </View>

              {q.initialComplaint ? (
                <View style={styles.complaintBox}>
                  <Text style={styles.complaintLabel}>
                    Keluhan / Gejala Pasien:
                  </Text>
                  <Text style={styles.complaintText}>{q.initialComplaint}</Text>
                </View>
              ) : null}

              <View style={{ marginTop: 10 }}>
                <BpjsSimulationBadge
                  method={q.paymentMethod}
                  bpjsNumber={q.bpjsNumber}
                />
              </View>

              {isToday ? (
                <TouchableOpacity
                  style={styles.primaryCallBtn}
                  onPress={() => handleCallPatient(q)}
                  disabled={updatingId === q.id}
                >
                  <Ionicons name="megaphone" size={17} color="#ffffff" />
                  <Text style={styles.primaryCallBtnText}>
                    {updatingId === q.id
                      ? "Memanggil Pasien..."
                      : "Panggil Pasien Masuk"}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.scheduledInfoBox}>
                  <Ionicons name="calendar-outline" size={15} color="#475569" />
                  <Text style={styles.scheduledInfoText}>
                    {isFutureDate
                      ? `Terjadwal untuk ${formatReadableDate(q.visitDate)} (pemanggilan aktif pada hari H)`
                      : `Arsip antrian tanggal ${formatReadableDate(q.visitDate)}`}
                  </Text>
                </View>
              )}
            </View>
          ))
        )
      ) : (
        /* Konten Tab 2: Panggilan & Pemeriksaan */
        <View style={{ gap: 12 }}>
          <View style={styles.subFilterRow}>
            <TouchableOpacity
              style={[
                styles.subChip,
                callSubFilter === "active" && styles.subChipActive,
              ]}
              onPress={() => setCallSubFilter("active")}
            >
              <Text
                style={[
                  styles.subChipText,
                  callSubFilter === "active" && styles.subChipTextActive,
                ]}
              >
                Dipanggil & Diperiksa ({activeCallsList.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.subChip,
                callSubFilter === "completed" && styles.subChipActive,
              ]}
              onPress={() => setCallSubFilter("completed")}
            >
              <Text
                style={[
                  styles.subChipText,
                  callSubFilter === "completed" && styles.subChipTextActive,
                ]}
              >
                Selesai Hari Ini ({completedList.length})
              </Text>
            </TouchableOpacity>
          </View>

          {displayedCallTabList.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="medkit-outline" size={30} color="#94a3b8" />
              <Text style={styles.emptyTitle}>
                {callSubFilter === "active"
                  ? "Belum ada pasien yang sedang dipanggil"
                  : "Belum ada pemeriksaan selesai hari ini"}
              </Text>
              <Text style={styles.emptySub}>
                {callSubFilter === "active"
                  ? 'Buka tab "Daftar Antrian" lalu tekan "Panggil Pasien Masuk" untuk mulai memanggil.'
                  : "Pasien yang telah selesai diperiksa dan diberi resep akan tercatat di sini."}
              </Text>
            </View>
          ) : (
            displayedCallTabList.map((q) => {
              const isCompleted = q.status === "completed";
              const isCalled = q.status === "called";

              return (
                <View key={q.id} style={styles.queueCard}>
                  <View style={styles.cardTop}>
                    <View>
                      <Text style={styles.queueNumber}>{q.queueNumber}</Text>
                      <Text style={styles.patientName}>{q.patientName}</Text>
                      <Text style={styles.clinicMeta}>{q.clinicName}</Text>
                    </View>
                    <View
                      style={[
                        styles.statusTag,
                        isCalled && { backgroundColor: "#e0f2fe" },
                        q.status === "in_progress" && {
                          backgroundColor: "#e0e7ff",
                        },
                        isCompleted && { backgroundColor: "#dcfce7" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusTagText,
                          isCalled && { color: "#0369a1" },
                          q.status === "in_progress" && { color: "#3730a3" },
                          isCompleted && { color: "#15803d" },
                        ]}
                      >
                        {QUEUE_STATUS_LABELS[q.status]}
                      </Text>
                    </View>
                  </View>

                  {q.initialComplaint ? (
                    <View style={styles.complaintBox}>
                      <Text style={styles.complaintLabel}>
                        Keluhan / Gejala Pasien:
                      </Text>
                      <Text style={styles.complaintText}>
                        {q.initialComplaint}
                      </Text>
                    </View>
                  ) : null}

                  <View style={{ marginTop: 10 }}>
                    <BpjsSimulationBadge
                      method={q.paymentMethod}
                      bpjsNumber={q.bpjsNumber}
                    />
                  </View>

                  {!isCompleted ? (
                    isToday ? (
                      <View style={styles.actionsRow}>
                        <TouchableOpacity
                          style={styles.examineBtn}
                          onPress={() => handleOpenExamine(q)}
                          disabled={updatingId === q.id}
                        >
                          <Ionicons
                            name="medkit-outline"
                            size={17}
                            color="#ffffff"
                          />
                          <Text style={styles.examineBtnText}>
                            {isCalled
                              ? "Mulai Periksa & Buat Resep"
                              : "Lanjut Periksa & Selesaikan"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.scheduledInfoBox}>
                        <Ionicons
                          name="lock-closed-outline"
                          size={15}
                          color="#475569"
                        />
                        <Text style={styles.scheduledInfoText}>
                          Pemeriksaan hanya dapat dilakukan pada tanggal hari ini
                        </Text>
                      </View>
                    )
                  ) : (
                    <View style={styles.doneBanner}>
                      <Ionicons
                        name="checkmark-done"
                        size={16}
                        color="#15803d"
                      />
                      <Text style={styles.doneText}>
                        Pemeriksaan & Resep Selesai Disimpan
                      </Text>
                    </View>
                  )}
                </View>
              );
            })
          )}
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
  mainTabsRow: {
    flexDirection: "row",
    gap: 8,
  },
  mainTabBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  mainTabBtnActive: {
    backgroundColor: "#0284c7",
    borderColor: "#0284c7",
  },
  mainTabText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#334155",
  },
  mainTabTextActive: {
    color: "#ffffff",
  },
  subFilterRow: {
    flexDirection: "row",
    gap: 8,
  },
  subChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  subChipActive: {
    backgroundColor: "#e0f2fe",
    borderColor: "#0284c7",
  },
  subChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  subChipTextActive: {
    color: "#0369a1",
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
  statusWaitingTag: {
    backgroundColor: "#fef3c7",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusWaitingText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#92400e",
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
  primaryCallBtn: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#0284c7",
    paddingVertical: 12,
    borderRadius: 10,
  },
  primaryCallBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  actionsRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 10,
  },
  examineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#059669",
    paddingVertical: 12,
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
  complaintBox: {
    marginTop: 10,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    padding: 10,
  },
  complaintLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  complaintText: {
    marginTop: 3,
    fontSize: 12,
    color: "#1e293b",
    lineHeight: 18,
  },
  dateFilterCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  dateFilterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  dateFilterLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: "#334155",
  },
  backTodayBtn: {
    backgroundColor: "#e0f2fe",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  backTodayText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#0369a1",
  },
  readOnlyBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#fef3c7",
    borderColor: "#fcd34d",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  readOnlyText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: "#92400e",
    lineHeight: 16,
  },
  scheduledInfoBox: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f1f5f9",
    padding: 10,
    borderRadius: 10,
  },
  scheduledInfoText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
});
