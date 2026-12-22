import React, { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { Ionicons } from "@expo/vector-icons";
import { auth, isFirebaseConfigured } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import { createResponsiveStyles } from "@/utils/responsive";

export default function LoginScreen() {
  const router = useRouter();
  const { firebaseUser, profile, loading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && firebaseUser && profile) {
      if (profile.role === "patient") {
        router.replace("/(patient)");
      } else if (profile.role === "doctor") {
        router.replace("/(doctor)");
      }
    }
  }, [firebaseUser, profile, loading, router]);

  const handleLogin = async () => {
    if (!isFirebaseConfigured) {
      Alert.alert(
        "Firebase Belum Dikonfigurasi",
        "Salin mobile/.env.example menjadi mobile/.env dan isi kredensial Firebase Anda."
      );
      return;
    }

    if (!email.trim() || !password) {
      Alert.alert("Input Belum Lengkap", "Masukkan email dan kata sandi.");
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      Alert.alert(
        "Gagal Masuk",
        err instanceof Error
          ? err.message
          : "Periksa kembali email dan kata sandi Anda."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("Demo1234!");
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#f0f9ff" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.brandWrap}>
          <View style={styles.logoCircle}>
            <Ionicons name="pulse" size={30} color="#ffffff" />
          </View>
          <Text style={styles.brandTitle}>MediTrack Mobile</Text>
          <Text style={styles.brandSub}>
            Portal Terpadu Pasien & Dokter Rumah Sakit
          </Text>
        </View>

        {!isFirebaseConfigured ? (
          <View style={styles.warningBox}>
            <Ionicons name="warning-outline" size={18} color="#b45309" />
            <Text style={styles.warningText}>
              File mobile/.env belum dikonfigurasi. Salin dari .env.example lalu
              mulai ulang Expo.
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Masuk Akun</Text>
          <Text style={styles.cardDesc}>
            Sistem otomatis mengarahkan ke halaman Pasien atau Dokter sesuai
            role akun Anda.
          </Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="nama@meditrack.id"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Kata Sandi</Text>
          <TextInput
            style={styles.input}
            placeholder="Masukkan kata sandi"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            style={[styles.primaryBtn, submitting && { opacity: 0.65 }]}
            onPress={handleLogin}
            disabled={submitting}
          >
            <Text style={styles.primaryBtnText}>
              {submitting ? "Memverifikasi..." : "Masuk"}
            </Text>
          </TouchableOpacity>

          <View style={styles.registerLinkRow}>
            <Text style={styles.registerHint}>Pasien baru? </Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text style={styles.registerLink}>Daftar Akun Pasien</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>

        {__DEV__ ? (
          <View style={styles.demoCard}>
            <Text style={styles.demoTitle}>
              Pintasan Akun Demo (Setelah Generate Data Demo di Web Admin)
            </Text>
            <View style={styles.demoBtnsRow}>
              <TouchableOpacity
                style={styles.demoChip}
                onPress={() => fillDemoAccount("rina.pasien@meditrack.id")}
              >
                <Text style={styles.demoChipText}>Pasien (BPJS Simulasi)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.demoChip}
                onPress={() => fillDemoAccount("agus.pasien@meditrack.id")}
              >
                <Text style={styles.demoChipText}>Pasien (Umum)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.demoChipDoc}
                onPress={() => fillDemoAccount("dr.andi@meditrack.id")}
              >
                <Text style={styles.demoChipDocText}>
                  dr. Andi (Poli Umum)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.demoChipDoc}
                onPress={() => fillDemoAccount("dr.budi@meditrack.id")}
              >
                <Text style={styles.demoChipDocText}>
                  dr. Budi (Poli Penyakit Dalam)
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = createResponsiveStyles({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    paddingVertical: 40,
  },
  brandWrap: {
    alignItems: "center",
    marginBottom: 22,
  },
  logoCircle: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: "#0284c7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0f172a",
  },
  brandSub: {
    fontSize: 13,
    color: "#475569",
    marginTop: 2,
  },
  warningBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef3c7",
    borderColor: "#fcd34d",
    borderWidth: 1,
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    color: "#92400e",
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0f172a",
  },
  cardDesc: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 4,
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 5,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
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
    fontSize: 15,
    fontWeight: "800",
  },
  registerLinkRow: {
    marginTop: 16,
    flexDirection: "row",
    justifyContent: "center",
  },
  registerHint: {
    fontSize: 13,
    color: "#64748b",
  },
  registerLink: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0284c7",
  },
  demoCard: {
    marginTop: 18,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#bae6fd",
  },
  demoTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0369a1",
    marginBottom: 10,
  },
  demoBtnsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  demoChip: {
    backgroundColor: "#f1f5f9",
    borderColor: "#cbd5e1",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  demoChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
  },
  demoChipDoc: {
    backgroundColor: "#e0f2fe",
    borderColor: "#7dd3fc",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  demoChipDocText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0369a1",
  },
});
