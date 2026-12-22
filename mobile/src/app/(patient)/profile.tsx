import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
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
import { formatReadableDate, isValidBpjsNumber } from "@/utils/date";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";
import { DatePickerField } from "@/components/DatePickerField";
import { createResponsiveStyles } from "@/utils/responsive";

function getInitials(name?: string | null): string {
  if (!name) return "PS";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function PatientProfileScreen() {
  const { profile, logout } = useAuth();
  const router = useRouter();

  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("1998-01-01");
  const [allergiesText, setAllergiesText] = useState("");
  const [useBpjs, setUseBpjs] = useState(false);
  const [bpjsNumber, setBpjsNumber] = useState("");
  const [saving, setSaving] = useState(false);

  const syncFormFromProfile = () => {
    if (!profile) return;
    setFullName(profile.fullName || "");
    setPhone(profile.phone || "");
    setDateOfBirth(profile.dateOfBirth || "1998-01-01");
    setAllergiesText(
      Array.isArray(profile.allergies) ? profile.allergies.join(", ") : ""
    );
    setUseBpjs(profile.insuranceType === "bpjs_simulasi");
    setBpjsNumber(profile.bpjsNumber || "");
  };

  useEffect(() => {
    syncFormFromProfile();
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
        dateOfBirth,
        allergies,
        insuranceType: useBpjs ? "bpjs_simulasi" : "umum",
        bpjsNumber: useBpjs ? bpjsNumber.trim() : null,
      });
      setIsEditing(false);
      Alert.alert("Berhasil", "Data profil pasien telah diperbarui.");
    } catch (err: unknown) {
      Alert.alert(
        "Gagal Menyimpan",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setSaving(false);
    }
  };

  const allergies = Array.isArray(profile?.allergies) ? profile.allergies : [];
  const medicalRecordNo = profile?.uid
    ? `MT-${profile.uid.slice(0, 6).toUpperCase()}`
    : "-";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* 1. Kartu Identitas Pasien (Hospital ID Banner) */}
      <View style={styles.heroBanner}>
        <View style={styles.heroTopRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>
              {getInitials(profile?.fullName)}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.heroName} numberOfLines={2}>
              {profile?.fullName || "Pasien MediTrack"}
            </Text>
            <Text style={styles.heroRm}>No. Rekam Medis: {medicalRecordNo}</Text>
            <View style={styles.heroBadgeRow}>
              <View style={styles.heroInsurancePill}>
                <Ionicons
                  name={
                    profile?.insuranceType === "bpjs_simulasi"
                      ? "shield-checkmark"
                      : "person"
                  }
                  size={13}
                  color="#ffffff"
                />
                <Text style={styles.heroInsuranceText}>
                  {profile?.insuranceType === "bpjs_simulasi"
                    ? "Simulasi BPJS (Non-Integrasi)"
                    : "Pasien Umum"}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* 2. Kartu Keamanan Medis (Riwayat Alergi Obat) */}
      <View
        style={[
          styles.card,
          allergies.length > 0 ? styles.allergyBorder : styles.safeBorder,
        ]}
      >
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWrap}>
            <Ionicons
              name={
                allergies.length > 0
                  ? "warning"
                  : "shield-checkmark-outline"
              }
              size={18}
              color={allergies.length > 0 ? "#be123c" : "#15803d"}
            />
            <Text
              style={[
                styles.sectionTitle,
                allergies.length > 0 && { color: "#be123c" },
              ]}
            >
              Riwayat Alergi Obat
            </Text>
          </View>
        </View>

        {allergies.length > 0 ? (
          <>
            <View style={styles.allergyChipsWrap}>
              {allergies.map((item) => (
                <View key={item} style={styles.allergyChip}>
                  <Text style={styles.allergyChipText}>{item}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.allergyNote}>
              Data ini otomatis ditampilkan sebagai peringatan merah di layar
              Dokter saat Anda diperiksa.
            </Text>
          </>
        ) : (
          <Text style={styles.safeText}>
            Tidak ada riwayat alergi obat yang tercatat pada profil medis Anda.
          </Text>
        )}
      </View>

      {/* 3. Kartu Informasi Pribadi (Mode Baca vs Mode Edit) */}
      <View style={styles.card}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWrap}>
            <Ionicons name="person-circle-outline" size={19} color="#0284c7" />
            <Text style={styles.sectionTitle}>Informasi Pribadi & Penjamin</Text>
          </View>

          {!isEditing ? (
            <TouchableOpacity
              style={styles.editPillBtn}
              onPress={() => setIsEditing(true)}
            >
              <Ionicons name="create-outline" size={14} color="#0284c7" />
              <Text style={styles.editPillText}>Edit</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!isEditing ? (
          <View style={styles.infoList}>
            <View style={styles.infoRow}>
              <View style={styles.infoIconBox}>
                <Ionicons name="mail-outline" size={16} color="#0284c7" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.infoLabel}>Email Akun</Text>
                <Text style={styles.infoValue}>{profile?.email || "-"}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconBox}>
                <Ionicons name="card-outline" size={16} color="#0284c7" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.infoLabel}>Nomor Induk Kependudukan (NIK)</Text>
                <Text style={styles.infoValue}>{profile?.nik || "-"}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconBox}>
                <Ionicons name="calendar-outline" size={16} color="#0284c7" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.infoLabel}>Tanggal Lahir</Text>
                <Text style={styles.infoValue}>
                  {profile?.dateOfBirth
                    ? formatReadableDate(profile.dateOfBirth)
                    : "-"}
                </Text>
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

            <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
              <View style={styles.infoIconBox}>
                <Ionicons name="medkit-outline" size={16} color="#0284c7" />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text style={styles.infoLabel}>Status Penjamin Layanan</Text>
                <BpjsSimulationBadge
                  method={profile?.insuranceType || "umum"}
                  bpjsNumber={profile?.bpjsNumber}
                />
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.editForm}>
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

            <Text style={styles.label}>Tanggal Lahir</Text>
            <DatePickerField
              value={dateOfBirth}
              onChange={setDateOfBirth}
              maximumDate={new Date()}
            />

            <Text style={styles.label}>
              Riwayat Alergi Obat (pisahkan dengan koma bila lebih dari satu)
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Penisilin, Aspirin (kosongkan jika tidak ada)"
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

            <View style={styles.editActionsRow}>
              <TouchableOpacity
                style={styles.cancelEditBtn}
                onPress={() => {
                  syncFormFromProfile();
                  setIsEditing(false);
                }}
              >
                <Text style={styles.cancelEditText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, saving && { opacity: 0.65 }]}
                onPress={handleSaveProfile}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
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
        <Text style={styles.logoutText}>Keluar dari Akun Pasien</Text>
      </TouchableOpacity>

      <Text style={styles.footerText}>MediTrack Patient Portal • v1.0</Text>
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
  heroName: {
    fontSize: 18,
    fontWeight: "800",
    color: "#ffffff",
  },
  heroRm: {
    fontSize: 12,
    fontWeight: "600",
    color: "#bae6fd",
    marginTop: 2,
  },
  heroBadgeRow: {
    marginTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  heroInsurancePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroInsuranceText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#ffffff",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  allergyBorder: {
    borderColor: "#fecdd3",
    backgroundColor: "#fffafb",
  },
  safeBorder: {
    borderColor: "#bbf7d0",
    backgroundColor: "#f8fffb",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  sectionTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
  },
  allergyChipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  allergyChip: {
    backgroundColor: "#ffe4e6",
    borderColor: "#fda4af",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  allergyChipText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#be123c",
  },
  allergyNote: {
    marginTop: 8,
    fontSize: 11,
    color: "#9f1239",
    lineHeight: 16,
  },
  safeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#15803d",
    lineHeight: 18,
  },
  editPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f0f9ff",
    borderWidth: 1,
    borderColor: "#bae6fd",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0284c7",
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
  editForm: {
    gap: 2,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginTop: 10,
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
  editActionsRow: {
    marginTop: 16,
    flexDirection: "row",
    gap: 10,
  },
  cancelEditBtn: {
    flex: 1,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelEditText: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "800",
  },
  saveBtn: {
    flex: 1.6,
    backgroundColor: "#0284c7",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  saveBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#fda4af",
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
