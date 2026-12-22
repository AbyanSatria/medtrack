import React, { useEffect, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import type { DoctorSchedule } from "@/types/meditrack";
import { createResponsiveStyles } from "@/utils/responsive";

function getDoctorInitials(name?: string | null): string {
  if (!name) return "DR";
  const cleaned = name
    .replace(/^(drg?\.|prof\.)\s*/i, "")
    .replace(/,.*$/, "")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DoctorProfileScreen() {
  const { profile, logout } = useAuth();
  const router = useRouter();
  const [activeDaysCount, setActiveDaysCount] = useState<number>(0);

  useEffect(() => {
    if (!profile?.uid) return;
    const q = query(
      collection(db, "doctor_schedules"),
      where("doctorId", "==", profile.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const activeDays = new Set(
          snap.docs
            .map((d) => d.data() as DoctorSchedule)
            .filter((s) => s.isActive)
            .map((s) => s.dayOfWeek)
        );
        setActiveDaysCount(activeDays.size);
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("doctor schedules count error:", err.message);
        }
      }
    );
    return () => unsub();
  }, [profile?.uid]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* 1. Kartu Kredensial Dokter (Medical Staff ID Banner) */}
      <View style={styles.heroBanner}>
        <View style={styles.heroTopRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>
              {getDoctorInitials(profile?.fullName)}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.verifiedPill}>
              <Ionicons name="checkmark-circle" size={13} color="#bbf7d0" />
              <Text style={styles.verifiedText}>Dokter Aktif Terverifikasi</Text>
            </View>
            <Text style={styles.heroName} numberOfLines={2}>
              {profile?.fullName || "Dokter MediTrack"}
            </Text>
            <Text style={styles.heroSpec}>
              {profile?.specialization || "Dokter Pemeriksa"}
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Ringkasan Praktik */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Ionicons name="business-outline" size={20} color="#0284c7" />
          <Text style={styles.statLabel}>Unit Poliklinik</Text>
          <Text style={styles.statValue} numberOfLines={1}>
            {profile?.clinicName || "Belum Diatur"}
          </Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="calendar-outline" size={20} color="#059669" />
          <Text style={styles.statLabel}>Jadwal Praktik</Text>
          <Text style={[styles.statValue, { color: "#059669" }]}>
            {activeDaysCount} Hari / Minggu
          </Text>
        </View>
      </View>

      {/* 3. Kartu Informasi Staf Medis */}
      <View style={styles.card}>
        <View style={styles.sectionTitleWrap}>
          <Ionicons name="id-card-outline" size={18} color="#0284c7" />
          <Text style={styles.sectionTitle}>Informasi Staf Medis</Text>
        </View>

        <View style={styles.infoList}>
          <View style={styles.infoRow}>
            <View style={styles.infoIconBox}>
              <Ionicons name="mail-outline" size={16} color="#0284c7" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.infoLabel}>Email Resmi</Text>
              <Text style={styles.infoValue}>{profile?.email || "-"}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoIconBox}>
              <Ionicons name="call-outline" size={16} color="#0284c7" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.infoLabel}>Nomor Telepon</Text>
              <Text style={styles.infoValue}>{profile?.phone || "-"}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoIconBox}>
              <Ionicons name="card-outline" size={16} color="#0284c7" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.infoLabel}>NIK / ID Staf</Text>
              <Text style={styles.infoValue}>{profile?.nik || "-"}</Text>
            </View>
          </View>

          <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
            <View style={styles.infoIconBox}>
              <Ionicons name="medkit-outline" size={16} color="#0284c7" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.infoLabel}>Unit Layanan & Spesialisasi</Text>
              <Text style={styles.infoValue}>
                {profile?.clinicName || "-"} • {profile?.specialization || "-"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.adminNoteBox}>
          <Ionicons
            name="information-circle-outline"
            size={15}
            color="#475569"
          />
          <Text style={styles.adminNoteText}>
            Pembaruan data penugasan poliklinik dan jadwal praktik dikelola oleh
            Administrator Rumah Sakit melalui Web Admin.
          </Text>
        </View>
      </View>

      {/* 4. Tombol Keluar & Footer */}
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

      <Text style={styles.footerText}>MediTrack Doctor Portal • v1.0</Text>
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
    paddingBottom: 40,
    gap: 14,
  },
  heroBanner: {
    backgroundColor: "#0369a1",
    borderRadius: 18,
    padding: 18,
    shadowColor: "#0369a1",
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 21,
    fontWeight: "800",
    color: "#ffffff",
  },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 4,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#dcfce7",
  },
  heroName: {
    fontSize: 18,
    fontWeight: "800",
    color: "#ffffff",
  },
  heroSpec: {
    fontSize: 12,
    fontWeight: "600",
    color: "#bae6fd",
    marginTop: 2,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748b",
    marginTop: 2,
  },
  statValue: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  sectionTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
  },
  infoList: {
    gap: 2,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  infoIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#f0f9ff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748b",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 2,
  },
  adminNoteBox: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  adminNoteText: {
    flex: 1,
    fontSize: 11,
    color: "#64748b",
    lineHeight: 16,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    borderColor: "#fda4af",
    borderWidth: 1,
    paddingVertical: 13,
    borderRadius: 14,
  },
  logoutText: {
    color: "#e11d48",
    fontSize: 14,
    fontWeight: "800",
  },
  footerText: {
    textAlign: "center",
    fontSize: 11,
    color: "#94a3b8",
    marginTop: 4,
  },
});
