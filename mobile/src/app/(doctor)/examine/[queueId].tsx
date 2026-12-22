import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { submitExaminationBatch } from "@/services/examinationService";
import { formatLocalDate, generateUuid } from "@/utils/date";
import {
  FREQUENCY_TIME_PRESETS,
  type PrescriptionItem,
  type QueueItem,
  type UserProfile,
} from "@/types/meditrack";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";
import { PrescriptionFormItem } from "@/components/PrescriptionFormItem";
import { createResponsiveStyles } from "@/utils/responsive";

function createBlankPrescriptionItem(startDate: string): PrescriptionItem {
  return {
    itemId: generateUuid(),
    medicineName: "",
    dosage: "500 mg",
    frequencyPerDay: 3,
    mealInstruction: "after_meal",
    scheduleTimes: [...FREQUENCY_TIME_PRESETS[3]],
    durationDays: 3,
    startDate,
    notes: "",
  };
}

export default function DoctorExaminePatientScreen() {
  const { queueId } = useLocalSearchParams<{ queueId: string }>();
  const router = useRouter();
  const today = formatLocalDate();

  const [queue, setQueue] = useState<QueueItem | null>(null);
  const [patient, setPatient] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Medical Record Inputs
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [icd10Code, setIcd10Code] = useState("");
  const [doctorNotes, setDoctorNotes] = useState("");

  // Dynamic Prescription Items
  const [items, setItems] = useState<PrescriptionItem[]>([
    createBlankPrescriptionItem(today),
  ]);

  useEffect(() => {
    async function loadQueueAndPatient() {
      if (!queueId) return;
      setLoading(true);
      try {
        const qSnap = await getDoc(doc(db, "queues", queueId));
        if (!qSnap.exists()) {
          Alert.alert("Tidak Ditemukan", "Dokumen antrian tidak ditemukan.");
          router.back();
          return;
        }
        const qData = {
          ...(qSnap.data() as Omit<QueueItem, "id">),
          id: qSnap.id,
        };
        setQueue(qData);
        if (qData.initialComplaint) {
          setChiefComplaint(qData.initialComplaint);
        }

        const pSnap = await getDoc(doc(db, "users", qData.patientId));
        if (pSnap.exists()) {
          setPatient({ ...(pSnap.data() as UserProfile), uid: pSnap.id });
        }
      } catch (err: unknown) {
        Alert.alert(
          "Gagal Memuat Data",
          err instanceof Error ? err.message : "Periksa koneksi internet Anda."
        );
      } finally {
        setLoading(false);
      }
    }

    loadQueueAndPatient();
  }, [queueId, router]);

  const totalMedicationLogsToGenerate = useMemo(() => {
    return items.reduce((acc, item) => {
      if (!item.medicineName.trim()) return acc;
      return acc + item.durationDays * item.scheduleTimes.length;
    }, 0);
  }, [items]);

  const handleAddMedicine = () => {
    setItems((prev) => [
      ...prev,
      createBlankPrescriptionItem(queue?.visitDate || today),
    ]);
  };

  const handleUpdateMedicine = (idx: number, updated: PrescriptionItem) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? updated : it)));
  };

  const handleRemoveMedicine = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAtomicBatch = async () => {
    if (!queue) return;

    if (!chiefComplaint.trim() || !diagnosis.trim()) {
      Alert.alert(
        "Pemeriksaan Belum Lengkap",
        "Keluhan utama dan Diagnosis wajib diisi."
      );
      return;
    }

    // Filter obat yang diisi (atau validasi semua item)
    const filledItems = items.filter((it) => it.medicineName.trim() !== "");
    for (let i = 0; i < filledItems.length; i++) {
      const it = filledItems[i];
      if (!it.dosage.trim()) {
        Alert.alert("Resep Belum Lengkap", `Isi dosis untuk obat #${i + 1}.`);
        return;
      }
      if (it.durationDays < 1) {
        Alert.alert(
          "Durasi Tidak Valid",
          `Durasi hari obat #${i + 1} minimal 1 hari.`
        );
        return;
      }
      const badTime = it.scheduleTimes.some(
        (t) => !/^([01]\d|2[0-3]):([0-5]\d)$/.test(t.trim())
      );
      if (badTime) {
        Alert.alert(
          "Format Jam Tidak Valid",
          `Gunakan format HH:mm (misal 07:00 atau 19:30) pada obat "${it.medicineName}".`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const normalizedItems = filledItems.map((it) => ({
        ...it,
        medicineName: it.medicineName.trim(),
        dosage: it.dosage.trim(),
        scheduleTimes: it.scheduleTimes.map((t) => t.trim()).sort(),
        // Mulai jadwal minum obat dari hari pemeriksaan (hari ini) agar langsung muncul di Beranda Pasien
        startDate: today,
      }));

      const res = await submitExaminationBatch({
        queue,
        chiefComplaint,
        diagnosis,
        icd10Code,
        doctorNotes,
        prescriptionItems: normalizedItems,
      });

      Alert.alert(
        "Pemeriksaan & Resep Tersimpan!",
        `Rekam medis berhasil disimpan secara atomik (writeBatch).\n• ${normalizedItems.length} item obat\n• ${res.generatedLogsCount} jadwal minum obat harian diterbitkan ke aplikasi Pasien.`,
        [
          {
            text: "Kembali ke Antrian",
            onPress: () => router.replace("/(doctor)"),
          },
        ]
      );
    } catch (err: unknown) {
      Alert.alert(
        "Gagal Menyimpan Pemeriksaan",
        err instanceof Error ? err.message : "Terjadi kesalahan transaksi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Memuat profil & alergi pasien...</Text>
      </View>
    );
  }

  if (!queue) return null;

  const allergies = Array.isArray(patient?.allergies) ? patient.allergies : [];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#f8fafc" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content}>
        {/* Profil Ringkas Pasien */}
        <View style={styles.card}>
          <View style={styles.patientTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.queueBadgeText}>
                ANTRIAN {queue.queueNumber} • {queue.clinicName}
              </Text>
              <Text style={styles.patientName}>{queue.patientName}</Text>
              <Text style={styles.metaText}>
                Tgl Lahir: {patient?.dateOfBirth || "-"} • NIK:{" "}
                {patient?.nik || "-"}
              </Text>
              <Text style={styles.metaText}>
                Dokter Pemeriksa: {queue.doctorName}
              </Text>
            </View>
          </View>

          <View style={{ marginTop: 10 }}>
            <BpjsSimulationBadge
              method={queue.paymentMethod}
              bpjsNumber={queue.bpjsNumber}
            />
          </View>

          {queue.initialComplaint ? (
            <View style={styles.initialComplaintBox}>
              <Text style={styles.initialComplaintLabel}>
                Keluhan Awal dari Pasien (Otomatis diisikan ke Anamnesis):
              </Text>
              <Text style={styles.initialComplaintText}>
                {queue.initialComplaint}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Peringatan Riwayat Alergi Obat */}
        {allergies.length > 0 ? (
          <View style={styles.allergyAlertCard}>
            <View style={styles.allergyHeader}>
              <Ionicons name="warning" size={22} color="#be123c" />
              <Text style={styles.allergyTitle}>
                PERINGATAN RIWAYAT ALERGI OBAT!
              </Text>
            </View>
            <Text style={styles.allergyDesc}>
              Pasien memiliki catatan alergi terhadap:{" "}
              <Text style={styles.allergyHighlight}>
                {allergies.join(", ")}
              </Text>
              . Pastikan resep obat tidak mengandung golongan tersebut.
            </Text>
          </View>
        ) : (
          <View style={styles.safeAllergyCard}>
            <Ionicons
              name="shield-checkmark-outline"
              size={18}
              color="#15803d"
            />
            <Text style={styles.safeAllergyText}>
              Tidak ada riwayat alergi obat yang tercatat pada profil pasien.
            </Text>
          </View>
        )}

        {/* Form Rekam Medis */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Hasil Pemeriksaan Klinis</Text>

          <Text style={styles.label}>Keluhan Utama (Anamnesis) *</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            multiline
            placeholder="Contoh: Demam 3 hari disertai batuk berdahak..."
            value={chiefComplaint}
            onChangeText={setChiefComplaint}
          />

          <Text style={styles.label}>Diagnosis Kerja *</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Infeksi Saluran Pernapasan Akut (ISPA)"
            value={diagnosis}
            onChangeText={setDiagnosis}
          />

          <Text style={styles.label}>Kode ICD-10 (Opsional)</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: J06.9"
            autoCapitalize="characters"
            value={icd10Code}
            onChangeText={setIcd10Code}
          />

          <Text style={styles.label}>Catatan & Edukasi Dokter</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            multiline
            placeholder="Instruksi perawatan di rumah atau jadwal kontrol..."
            value={doctorNotes}
            onChangeText={setDoctorNotes}
          />
        </View>

        {/* Form Resep Obat Terstruktur */}
        <View style={styles.card}>
          <View style={styles.rxHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>
                2. Resep Obat & Jadwal Minum Terstruktur
              </Text>
              <Text style={styles.rxSub}>
                Otomatis menerbitkan {totalMedicationLogsToGenerate} jadwal
                pengingat harian ke aplikasi Pasien.
              </Text>
            </View>
          </View>

          <View style={{ marginTop: 12 }}>
            {items.map((item, idx) => (
              <PrescriptionFormItem
                key={item.itemId}
                index={idx}
                item={item}
                canRemove={items.length > 0}
                onChange={(updated) => handleUpdateMedicine(idx, updated)}
                onRemove={() => handleRemoveMedicine(idx)}
              />
            ))}
          </View>

          <TouchableOpacity
            style={styles.addMedBtn}
            onPress={handleAddMedicine}
          >
            <Ionicons name="add-circle-outline" size={18} color="#0284c7" />
            <Text style={styles.addMedBtnText}>Tambah Item Obat</Text>
          </TouchableOpacity>
        </View>

        {/* Tombol Simpan Atomik writeBatch */}
        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.65 }]}
          onPress={handleSaveAtomicBatch}
          disabled={submitting}
        >
          <Ionicons name="checkmark-done-circle" size={20} color="#ffffff" />
          <Text style={styles.submitBtnText}>
            {submitting
              ? "Menyimpan Batch Transaksi..."
              : "Simpan Pemeriksaan & Terbitkan Resep"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = createResponsiveStyles({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: "#64748b",
  },
  content: {
    padding: 16,
    paddingBottom: 44,
    gap: 14,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  patientTop: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  queueBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#0284c7",
    letterSpacing: 0.5,
  },
  patientName: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  metaText: {
    fontSize: 12,
    color: "#475569",
    marginTop: 3,
  },
  initialComplaintBox: {
    marginTop: 12,
    backgroundColor: "#f0f9ff",
    borderColor: "#bae6fd",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  initialComplaintLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0369a1",
  },
  initialComplaintText: {
    marginTop: 3,
    fontSize: 13,
    color: "#0f172a",
    lineHeight: 19,
  },
  allergyAlertCard: {
    backgroundColor: "#fff1f2",
    borderColor: "#fb7185",
    borderWidth: 2,
    borderRadius: 16,
    padding: 14,
  },
  allergyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  allergyTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#be123c",
  },
  allergyDesc: {
    marginTop: 6,
    fontSize: 13,
    color: "#881337",
    lineHeight: 19,
  },
  allergyHighlight: {
    fontWeight: "900",
    textDecorationLine: "underline",
  },
  safeAllergyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#dcfce7",
    borderColor: "#86efac",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  safeAllergyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    color: "#166534",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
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
  multiline: {
    minHeight: 74,
    textAlignVertical: "top",
  },
  rxHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  rxSub: {
    fontSize: 12,
    color: "#0369a1",
    marginTop: 2,
    fontWeight: "600",
  },
  addMedBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#0284c7",
    backgroundColor: "#f0f9ff",
  },
  addMedBtnText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0284c7",
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingVertical: 15,
    borderRadius: 14,
  },
  submitBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "800",
  },
});
