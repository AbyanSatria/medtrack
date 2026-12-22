import React, { useEffect, useMemo, useState } from "react";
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
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import { takeOnlineQueueTransaction } from "@/services/queueService";
import {
  formatLocalDate,
  formatReadableDate,
  getDayOfWeekIndo,
  isValidBpjsNumber,
} from "@/utils/date";
import type { Clinic, QueueItem } from "@/types/meditrack";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";
import { DatePickerField } from "@/components/DatePickerField";
import { createResponsiveStyles } from "@/utils/responsive";

export default function PatientTakeQueueScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const today = formatLocalDate();

  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [myQueues, setMyQueues] = useState<QueueItem[]>([]);

  const [selectedClinicId, setSelectedClinicId] = useState<string>("");
  const [visitDate, setVisitDate] = useState<string>(today);
  const [initialComplaint, setInitialComplaint] = useState<string>("");

  const [useBpjsSimulasi, setUseBpjsSimulasi] = useState<boolean>(false);
  const [bpjsNumber, setBpjsNumber] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (profile) {
      setUseBpjsSimulasi(profile.insuranceType === "bpjs_simulasi");
      setBpjsNumber(profile.bpjsNumber || "");
    }
  }, [profile]);

  useEffect(() => {
    if (!profile?.uid) return;
    const unsubClinics = onSnapshot(
      collection(db, "clinics"),
      (snap) => {
        const activeClinics = snap.docs
          .map((d) => ({ ...(d.data() as Omit<Clinic, "id">), id: d.id }))
          .filter((c) => c.isActive)
          .sort((a, b) => a.name.localeCompare(b.name));
        setClinics(activeClinics);
        if (activeClinics.length > 0 && !selectedClinicId) {
          setSelectedClinicId(activeClinics[0].id);
        }
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("clinics listener error:", err.message);
        }
      }
    );

    const q = query(
      collection(db, "queues"),
      where("patientId", "==", profile.uid)
    );
    const unsubQueues = onSnapshot(
      q,
      (snap) => {
        setMyQueues(
          snap.docs.map((d) => ({
            ...(d.data() as Omit<QueueItem, "id">),
            id: d.id,
          }))
        );
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("patient queues listener error:", err.message);
        }
      }
    );

    return () => {
      unsubClinics();
      unsubQueues();
    };
  }, [profile?.uid, selectedClinicId]);

  const selectedDayName = useMemo(
    () => getDayOfWeekIndo(visitDate),
    [visitDate]
  );

  const handleTakeQueue = async () => {
    if (!profile) return;
    const clinic = clinics.find((c) => c.id === selectedClinicId);

    if (!clinic) {
      Alert.alert("Pilih Poliklinik", "Silakan pilih poliklinik tujuan.");
      return;
    }
    if (!visitDate || visitDate < today) {
      Alert.alert(
        "Tanggal Tidak Valid",
        "Pilih tanggal kunjungan mulai dari hari ini ke depan."
      );
      return;
    }
    if (!initialComplaint.trim()) {
      Alert.alert(
        "Keluhan Belum Diisi",
        "Jelaskan keluhan atau gejala yang Anda rasakan agar dokter dapat mengetahui kondisi Anda."
      );
      return;
    }
    if (useBpjsSimulasi && !isValidBpjsNumber(bpjsNumber)) {
      Alert.alert(
        "Nomor Simulasi BPJS Tidak Valid",
        "Masukkan tepat 13 digit angka untuk nomor dummy BPJS."
      );
      return;
    }

    const duplicate = myQueues.find(
      (q) =>
        q.clinicId === clinic.id &&
        q.visitDate === visitDate &&
        (q.status === "waiting" ||
          q.status === "called" ||
          q.status === "in_progress")
    );
    if (duplicate) {
      Alert.alert(
        "Antrian Sudah Ada",
        `Anda sudah memiliki nomor antrian aktif (${duplicate.queueNumber}) di ${clinic.name} untuk tanggal tersebut.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await takeOnlineQueueTransaction({
        visitDate,
        patientId: profile.uid,
        patientName: profile.fullName,
        clinicId: clinic.id,
        clinicName: clinic.name,
        clinicCode: clinic.code,
        initialComplaint: initialComplaint.trim(),
        paymentMethod: useBpjsSimulasi ? "bpjs_simulasi" : "umum",
        bpjsNumber: useBpjsSimulasi ? bpjsNumber.trim() : null,
      });

      Alert.alert(
        "Nomor Antrian Diterbitkan!",
        `Nomor Antrian Anda: ${res.queueNumber}\nPoliklinik: ${
          clinic.name
        }\nTanggal: ${formatReadableDate(
          visitDate
        )}\n\nDokter pemeriksa akan ditetapkan oleh Admin sesuai ketersediaan jadwal.`,
        [
          {
            text: "Lihat Daftar Antrian",
            onPress: () => router.replace("/(patient)/queue"),
          },
        ]
      );
    } catch (err: unknown) {
      Alert.alert(
        "Gagal Mengambil Antrian",
        err instanceof Error ? err.message : "Terjadi kesalahan koneksi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.formCard}>
        <Text style={styles.cardTitle}>Daftar Antrian Baru</Text>
        <Text style={styles.cardDesc}>
          Pilih poliklinik, tanggal kunjungan, dan jenis penjamin.
        </Text>

        {/* 1. Pilih Poliklinik */}
        <Text style={styles.label}>1. Pilih Poliklinik</Text>
        {clinics.length === 0 ? (
          <Text style={styles.emptyHint}>
            Belum ada Poliklinik aktif. Jalankan &quot;Generate Data Demo&quot; di
            Web Admin terlebih dahulu.
          </Text>
        ) : (
          <View style={styles.chipsWrap}>
            {clinics.map((c) => {
              const active = c.id === selectedClinicId;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setSelectedClinicId(c.id)}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {c.name} ({c.code})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* 2. Pilih Tanggal Kunjungan */}
        <Text style={styles.label}>
          2. Pilih Tanggal Kunjungan ({selectedDayName})
        </Text>
        <DatePickerField
          value={visitDate}
          onChange={setVisitDate}
          minimumDate={new Date()}
          placeholder="Pilih tanggal kunjungan"
        />

        {/* 3. Keluhan / Gejala yang Dirasakan */}
        <Text style={styles.label}>
          3. Keluhan / Gejala yang Dirasakan *
        </Text>
        <TextInput
          style={styles.complaintInput}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
          placeholder="Ceritakan secara lengkap gejala atau keluhan yang Anda rasakan (misal: demam sejak 2 hari lalu, pusing, nyeri tenggorokan saat menelan, batuk kering...)"
          placeholderTextColor="#94a3b8"
          value={initialComplaint}
          onChangeText={setInitialComplaint}
        />

        {/* Info Penetapan Dokter oleh Admin */}
        <View style={styles.infoNote}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color="#0369a1"
          />
          <Text style={styles.infoNoteText}>
            Dokter pemeriksa akan ditetapkan secara otomatis oleh Admin
            berdasarkan dokter yang tersedia di poliklinik pada tanggal
            kunjungan Anda.
          </Text>
        </View>

        {/* 3. Penjamin */}
        <View style={styles.bpjsBox}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bpjsTitle}>Penjamin: Simulasi BPJS</Text>
              <Text style={styles.bpjsSub}>
                Matikan toggle untuk mendaftar sebagai Pasien Umum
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
              <Text style={styles.inputLabel}>
                Nomor Dummy BPJS (13 Digit Angka)
              </Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={13}
                placeholder="0001234567891"
                value={bpjsNumber}
                onChangeText={(t) => setBpjsNumber(t.replace(/\D/g, ""))}
              />
            </View>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.65 }]}
          onPress={handleTakeQueue}
          disabled={submitting}
        >
          <Text style={styles.submitBtnText}>
            {submitting
              ? "Menerbitkan Nomor Antrian..."
              : "Ambil Nomor Antrian Sekarang"}
          </Text>
        </TouchableOpacity>
      </View>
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
  },
  formCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0f172a",
  },
  cardDesc: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
    marginBottom: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e293b",
    marginTop: 12,
    marginBottom: 8,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
  },
  chipActive: {
    backgroundColor: "#0284c7",
    borderColor: "#0284c7",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  chipTextActive: {
    color: "#ffffff",
  },
  infoNote: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#f0f9ff",
    borderWidth: 1,
    borderColor: "#bae6fd",
    borderRadius: 12,
    padding: 10,
  },
  infoNoteText: {
    flex: 1,
    fontSize: 12,
    color: "#0369a1",
    lineHeight: 17,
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
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 4,
  },
  input: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: "#0f172a",
  },
  complaintInput: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 112,
    fontSize: 13,
    lineHeight: 20,
    color: "#0f172a",
  },
  submitBtn: {
    marginTop: 16,
    backgroundColor: "#0284c7",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  submitBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  emptyHint: {
    fontSize: 12,
    color: "#64748b",
    fontStyle: "italic",
  },
});
