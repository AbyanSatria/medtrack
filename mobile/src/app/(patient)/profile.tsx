import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { doc, updateDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import { scheduleDemoNotificationIn5Seconds } from "@/services/notificationService";
import { isValidBpjsNumber } from "@/utils/date";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";

export default function PatientProfileScreen() {
  const { profile, logout } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [allergiesText, setAllergiesText] = useState("");
  const [useBpjs, setUseBpjs] = useState(false);
  const [bpjsNumber, setBpjsNumber] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || "");
    setPhone(profile.phone || "");
    setAllergiesText(
      Array.isArray(profile.allergies) ? profile.allergies.join(", ") : ""
    );
    setUseBpjs(profile.insuranceType === "bpjs_simulasi");
    setBpjsNumber(profile.bpjsNumber || "");
  }, [profile]);

  const handleSaveProfile = async () => {
    if (!profile) return;
    if (useBpjs && !isValidBpjsNumber(bpjsNumber)) {
      Alert.alert(
        "Nomor Simulasi BPJS Tidak Valid",
        "Masukkan tepat 13 digit angka untuk nomor dummy Simulasi BPJS."
      );
      return;
    }

    const allergies = allergiesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      await updateDoc(doc(db, "users", profile.uid), {
        fullName: fullName.trim() || profile.fullName,
        phone: phone.trim() || "-",
        allergies,
        insuranceType: useBpjs ? "bpjs_simulasi" : "umum",
        bpjsNumber: useBpjs ? bpjsNumber.trim() : null,
      });
      Alert.alert("Berhasil", "Profil & preferensi penjamin Anda diperbarui.");
    } catch (err: unknown) {
      Alert.alert(
        "Gagal Menyimpan",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDemoNotification = async () => {
    const ok = await scheduleDemoNotificationIn5Seconds();
    if (ok) {
      Alert.alert(
        "Tes Pengingat Dijadwalkan",
        "Notifikasi lokal contoh akan berbunyi dalam 5 detik."
      );
    } else {
      Alert.alert(
        "Izin Notifikasi Tidak Tersedia",
        "Aktifkan izin notifikasi pada perangkat mobile Anda."
      );
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Demo Notifikasi Lokal */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Pengingat Minum Obat (Notifikasi Lokal)</Text>
        <Text style={styles.cardDesc}>
          Aplikasi otomatis menjadwalkan pengingat lokal sesuai jam minum obat
          dari resep dokter. Gunakan tombol di bawah untuk uji coba presentasi:
        </Text>

        <TouchableOpacity
          style={styles.demoNotifBtn}
          onPress={handleDemoNotification}
        >
          <Ionicons name="notifications" size={18} color="#ffffff" />
          <Text style={styles.demoNotifText}>Tes Pengingat (5 detik)</Text>
        </TouchableOpacity>
      </View>

      {/* Form Profil & Simulasi BPJS */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Identitas & Keamanan Medis</Text>
        <Text style={styles.emailInfo}>Email: {profile?.email}</Text>
        <Text style={styles.emailInfo}>NIK: {profile?.nik || "-"}</Text>

        <Text style={styles.label}>Nama Lengkap</Text>
        <TextInput
          style={styles.input}
          value={fullName}
          onChangeText={setFullName}
        />

        <Text style={styles.label}>No. Telepon</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        <Text style={styles.label}>
          Riwayat Alergi Obat (Ditampilkan ke Dokter Saat Pemeriksaan)
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Contoh: Penisilin, Aspirin"
          value={allergiesText}
          onChangeText={setAllergiesText}
        />

        <View style={styles.bpjsBox}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bpjsTitle}>Mode Simulasi BPJS</Text>
              <Text style={styles.bpjsSub}>
                Default penjamin adalah Pasien Umum
              </Text>
            </View>
            <Switch
              value={useBpjs}
              onValueChange={setUseBpjs}
              trackColor={{ false: "#cbd5e1", true: "#7dd3fc" }}
              thumbColor={useBpjs ? "#0284c7" : "#f8fafc"}
            />
          </View>

          <View style={{ marginTop: 8 }}>
            <BpjsSimulationBadge
              method={useBpjs ? "bpjs_simulasi" : "umum"}
              bpjsNumber={useBpjs ? bpjsNumber : null}
            />
          </View>

          {useBpjs ? (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.label}>Nomor Dummy BPJS (13 Digit)</Text>
              <TextInput
                style={styles.input}
                maxLength={13}
                keyboardType="number-pad"
                placeholder="0001234567891"
                value={bpjsNumber}
                onChangeText={(t) => setBpjsNumber(t.replace(/\D/g, ""))}
              />
            </View>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.65 }]}
          onPress={handleSaveProfile}
          disabled={saving}
        >
          <Text style={styles.saveBtnText}>
            {saving ? "Menyimpan..." : "Simpan Perubahan Profil"}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={async () => {
          await logout();
          router.replace("/(auth)/login");
        }}
      >
        <Ionicons name="log-out-outline" size={18} color="#e11d48" />
        <Text style={styles.logoutText}>Keluar dari Akun Pasien</Text>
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
    paddingBottom: 40,
    gap: 16,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  cardDesc: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 4,
    lineHeight: 18,
  },
  demoNotifBtn: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#0369a1",
    paddingVertical: 12,
    borderRadius: 12,
  },
  demoNotifText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  emailInfo: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginTop: 12,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
  bpjsBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bpjsTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  bpjsSub: {
    fontSize: 11,
    color: "#64748b",
  },
  saveBtn: {
    marginTop: 16,
    backgroundColor: "#0284c7",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  saveBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fda4af",
    paddingVertical: 13,
    borderRadius: 12,
  },
  logoutText: {
    color: "#e11d48",
    fontSize: 14,
    fontWeight: "800",
  },
});
