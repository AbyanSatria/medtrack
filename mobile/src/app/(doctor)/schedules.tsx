import React, { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import { DAYS_OF_WEEK, type DoctorSchedule } from "@/types/meditrack";
import { createResponsiveStyles } from "@/utils/responsive";

export default function DoctorSchedulesScreen() {
  const { profile } = useAuth();
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);

  useEffect(() => {
    if (!profile?.uid) return;
    const q = query(
      collection(db, "doctor_schedules"),
      where("doctorId", "==", profile.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            ...(d.data() as Omit<DoctorSchedule, "id">),
            id: d.id,
          }))
          .sort(
            (a, b) =>
              DAYS_OF_WEEK.indexOf(a.dayOfWeek) -
              DAYS_OF_WEEK.indexOf(b.dayOfWeek)
          );
        setSchedules(list);
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("doctor schedules listener error:", err.message);
        }
      }
    );
    return () => unsub();
  }, [profile?.uid]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <Text style={styles.title}>Jadwal Praktik Mingguan</Text>
        <Text style={styles.subtitle}>
          {profile?.fullName || "Dokter"} •{" "}
          {profile?.clinicName || "Poliklinik"}
        </Text>
      </View>

      {schedules.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="calendar-clear-outline" size={30} color="#94a3b8" />
          <Text style={styles.emptyTitle}>Belum Ada Jadwal Praktik</Text>
          <Text style={styles.emptySub}>
            Jadwal praktik Anda diatur oleh Administrator melalui Web Admin.
          </Text>
        </View>
      ) : (
        <View style={styles.listCard}>
          {schedules.map((s, idx) => (
            <View
              key={s.id}
              style={[
                styles.schedRow,
                idx === schedules.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.dayText}>{s.dayOfWeek}</Text>
                <Text style={styles.clinicText}>{s.clinicName}</Text>
              </View>

              <View style={styles.rightCol}>
                <Text style={styles.timeText}>
                  {s.startTime} - {s.endTime} WIB
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    s.isActive ? styles.pillActive : styles.pillInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      s.isActive
                        ? styles.statusTextActive
                        : styles.statusTextInactive,
                    ]}
                  >
                    {s.isActive ? "Aktif" : "Libur"}
                  </Text>
                </View>
              </View>
            </View>
          ))}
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
  headerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#bae6fd",
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0284c7",
    marginTop: 3,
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
  listCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  schedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    gap: 10,
  },
  dayText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
  },
  clinicText: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  rightCol: {
    alignItems: "flex-end",
    gap: 4,
    flexShrink: 0,
  },
  timeText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0284c7",
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  pillActive: {
    backgroundColor: "#dcfce7",
  },
  pillInactive: {
    backgroundColor: "#f1f5f9",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  statusTextActive: {
    color: "#15803d",
  },
  statusTextInactive: {
    color: "#64748b",
  },
});
