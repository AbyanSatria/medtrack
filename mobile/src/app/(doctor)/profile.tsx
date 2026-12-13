import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import { DAYS_OF_WEEK, type DoctorSchedule } from "@/types/meditrack";

export default function DoctorProfileScreen() {
  const { profile, logout } = useAuth();
  const router = useRouter();
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);

  useEffect(() => {
    if (!profile?.uid) return;
    const q = query(
      collection(db, "doctor_schedules"),
      where("doctorId", "==", profile.uid)
    );
    const unsub = onSnapshot(q, (snap) => {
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
    });
    return () => unsub();
  }, [profile?.uid]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.name}>{profile?.fullName}</Text>
        <Text style={styles.spec}>
          {profile?.specialization || "Dokter Pemeriksa"}
        </Text>
        <View style={styles.clinicPill}>
          <Ionicons name="business-outline" size={15} color="#0369a1" />
          <Text style={styles.clinicText}>
            {profile?.clinicName || "Poliklinik Belum Ditugaskan"}
          </Text>
        </View>
        <Text style={styles.meta}>Email: {profile?.email}</Text>
        <Text style={styles.meta}>Telepon: {profile?.phone || "-"}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Jadwal Praktik Saya ({schedules.length})
        </Text>
        {schedules.length === 0 ? (
          <Text style={styles.empty}>
            Jadwal praktik diatur oleh Administrator melalui Web Admin.
          </Text>
        ) : (
          schedules.map((s) => (
            <View key={s.id} style={styles.schedRow}>
              <View>
                <Text style={styles.dayText}>{s.dayOfWeek}</Text>
                <Text style={styles.schedClinic}>{s.clinicName}</Text>
              </View>
              <Text style={styles.timeText}>
                {s.startTime} - {s.endTime} WIB
              </Text>
            </View>
          ))
        )}
      </View>

      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={async () => {
          await logout();
          router.replace("/(auth)/login");
        }}
      >
        <Ionicons name="log-out-outline" size={18} color="#e11d48" />
        <Text style={styles.logoutText}>Keluar dari Akun Dokter</Text>
      </TouchableOpacity>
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
    gap: 16,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  name: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0f172a",
  },
  spec: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
    marginTop: 2,
  },
  clinicPill: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: "#e0f2fe",
    borderColor: "#7dd3fc",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  clinicText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#0369a1",
  },
  meta: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 10,
  },
  empty: {
    fontSize: 12,
    color: "#64748b",
  },
  schedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  dayText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
  },
  schedClinic: {
    fontSize: 11,
    color: "#64748b",
  },
  timeText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0284c7",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fff1f2",
    borderColor: "#fda4af",
    borderWidth: 1,
    paddingVertical: 13,
    borderRadius: 12,
  },
  logoutText: {
    color: "#e11d48",
    fontSize: 14,
    fontWeight: "800",
  },
});
