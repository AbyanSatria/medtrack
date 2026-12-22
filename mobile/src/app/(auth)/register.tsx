import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "@/services/firebase";
import { isValidBpjsNumber } from "@/utils/date";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";
import { DatePickerField } from "@/components/DatePickerField";
import { createResponsiveStyles } from "@/utils/responsive";

export default function RegisterPatientScreen() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nik, setNik] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("1998-05-15");
  const [allergiesText, setAllergiesText] = useState("");

  // Default penjamin: Umum. Toggle opsional Simulasi BPJS
  const [useBpjsSimulasi, setUseBpjsSimulasi] = useState(false);
  const [bpjsNumber, setBpjsNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password) {
      Alert.alert(
        "Data Belum Lengkap",
        "Nama lengkap, email, dan kata sandi wajib diisi."
      );
      return;
    }

    if (password.length < 6) {
      Alert.alert("Kata Sandi Lemah", "Kata sandi minimal 6 karakter.");
      return;
    }

    if (useBpjsSimulasi && !isValidBpjsNumber(bpjsNumber)) {
      Alert.alert(
        "Nomor Simulasi BPJS Tidak Valid",
        "Masukkan tepat 13 digit angka untuk nomor dummy Simulasi BPJS."
      );
      return;
    }

    const allergies = allergiesText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      const uid = cred.user.uid;

      await setDoc(doc(db, "users", uid), {
        uid,
        email: email.trim(),
        fullName: fullName.trim(),
        role: "patient",
        nik: nik.trim() || "-",
        phone: phone.trim() || "-",
        dateOfBirth: dateOfBirth.trim() || "1998-01-01",
        allergies,
        insuranceType: useBpjsSimulasi ? "bpjs_simulasi" : "umum",
        bpjsNumber: useBpjsSimulasi ? bpjsNumber.trim() : null,
        specialization: null,
        clinicId: null,
        clinicName: null,
        createdAt: serverTimestamp(),
      });

      router.replace("/(patient)");
    } catch (err: unknown) {
      Alert.alert(
        "Gagal Mendaftar",
        err instanceof Error ? err.message : "Terjadi kesalahan saat registrasi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#f8fafc" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Registrasi Pasien Baru</Text>
          <Text style={styles.subtitle}>
            Lengkapi data diri dan riwayat alergi obat untuk keamanan pelayanan
            medis Anda.
          </Text>

          <Text style={styles.label}>Nama Lengkap *</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Rina Wulandari"
            value={fullName}
            onChangeText={setFullName}
          />

          <Text style={styles.label}>Email *</Text>
          <TextInput
            style={styles.input}
            placeholder="nama@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Kata Sandi * (min. 6 karakter)</Text>
          <TextInput
            style={styles.input}
            placeholder="Minimal 6 karakter"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>NIK</Text>
              <TextInput
                style={styles.input}
                placeholder="16 digit NIK"
                keyboardType="number-pad"
                maxLength={16}
                value={nik}
                onChangeText={setNik}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>No. Telepon</Text>
              <TextInput
                style={styles.input}
                placeholder="0812xxxx"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>
          </View>

          <Text style={styles.label}>Tanggal Lahir *</Text>
          <DatePickerField
            value={dateOfBirth}
            onChange={setDateOfBirth}
            maximumDate={new Date()}
            placeholder="Pilih tanggal lahir"
          />

          <Text style={styles.label}>
            Riwayat Alergi Obat (pisahkan dengan koma bila ada)
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Penisilin, Aspirin (kosongkan jika tidak ada)"
            value={allergiesText}
            onChangeText={setAllergiesText}
          />

          {/* Penjamin Default Umum + Opsi Simulasi BPJS */}
          <View style={styles.bpjsSection}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.bpjsTitle}>
                  Gunakan Mode Simulasi BPJS (Opsional)
                </Text>
                <Text style={styles.bpjsHint}>
                  Default penjamin adalah Pasien Umum.
                </Text>
              </View>
              <Switch
                value={useBpjsSimulasi}
                onValueChange={setUseBpjsSimulasi}
                trackColor={{ false: "#cbd5e1", true: "#7dd3fc" }}
                thumbColor={useBpjsSimulasi ? "#0284c7" : "#f8fafc"}
              />
            </View>

            <View style={{ marginTop: 8 }}>
              <BpjsSimulationBadge
                method={useBpjsSimulasi ? "bpjs_simulasi" : "umum"}
              />
            </View>

            {useBpjsSimulasi ? (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.label}>
                  Nomor Dummy BPJS (Wajib 13 Digit Angka) *
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Contoh: 0001234567891"
                  keyboardType="number-pad"
                  maxLength={13}
                  value={bpjsNumber}
                  onChangeText={(val) =>
                    setBpjsNumber(val.replace(/\D/g, ""))
                  }
                />
                <Text style={styles.digitCounter}>
                  {bpjsNumber.length}/13 digit{" "}
                  {isValidBpjsNumber(bpjsNumber) ? "✓ Format Valid" : ""}
                </Text>
              </View>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, submitting && { opacity: 0.65 }]}
            onPress={handleRegister}
            disabled={submitting}
          >
            <Text style={styles.primaryBtnText}>
              {submitting ? "Mendaftarkan Akun..." : "Daftar Sebagai Pasien"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
          >
            <Text style={styles.backBtnText}>
              Sudah punya akun? Kembali ke Halaman Masuk
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = createResponsiveStyles({
  container: {
    padding: 18,
    paddingVertical: 36,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 4,
    marginBottom: 12,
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
  row2: {
    flexDirection: "row",
    gap: 10,
  },
  bpjsSection: {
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
    gap: 10,
  },
  bpjsTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  bpjsHint: {
    fontSize: 11,
    color: "#64748b",
  },
  digitCounter: {
    marginTop: 4,
    fontSize: 11,
    color: "#0369a1",
    fontWeight: "600",
  },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: "#0284c7",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  backBtn: {
    marginTop: 14,
    alignItems: "center",
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0284c7",
  },
});
