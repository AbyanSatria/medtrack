import React, { useEffect } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { createResponsiveStyles } from "@/utils/responsive";

export default function IndexRoleGatekeeper() {
  const { firebaseUser, profile, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!firebaseUser) {
      router.replace("/(auth)/login");
      return;
    }

    if (profile?.role === "patient") {
      router.replace("/(patient)");
    } else if (profile?.role === "doctor") {
      router.replace("/(doctor)");
    }
  }, [firebaseUser, profile, loading, router]);

  if (!loading && firebaseUser && profile?.role === "admin") {
    return (
      <View style={styles.centered}>
        <Text style={styles.adminTitle}>Akun Administrator Rumah Sakit</Text>
        <Text style={styles.adminDesc}>
          Akun ber-role Admin dikelola melalui aplikasi Web Admin
          (/web-admin). Gunakan akun Pasien atau Dokter pada aplikasi Mobile
          ini.
        </Text>
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={async () => {
            await logout();
            router.replace("/(auth)/login");
          }}
        >
          <Text style={styles.logoutText}>Keluar & Ganti Akun</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color="#0284c7" />
      <Text style={styles.loadingText}>Memuat MediTrack...</Text>
    </View>
  );
}

const styles = createResponsiveStyles({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },
  adminTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  adminDesc: {
    marginTop: 8,
    fontSize: 13,
    color: "#475569",
    textAlign: "center",
    lineHeight: 20,
  },
  logoutBtn: {
    marginTop: 20,
    backgroundColor: "#e11d48",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  logoutText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
});
