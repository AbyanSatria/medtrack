import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import { formatReadableDate, toMillis } from "@/utils/date";
import {
  MEAL_INSTRUCTION_LABELS,
  type MedicalRecord,
  type Prescription,
} from "@/types/meditrack";
import { createResponsiveStyles } from "@/utils/responsive";

export default function PatientMedicalHistoryScreen() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);

  useEffect(() => {
    if (!profile?.uid) return;

    const qRecords = query(
      collection(db, "medical_records"),
      where("patientId", "==", profile.uid)
    );
    const unsubRecords = onSnapshot(
      qRecords,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            ...(d.data() as Omit<MedicalRecord, "id">),
            id: d.id,
          }))
          // Rekam medis & resep terbaru selalu di paling atas
          .sort((a, b) => {
            const timeDiff = toMillis(b.createdAt) - toMillis(a.createdAt);
            if (timeDiff !== 0) return timeDiff;
            return b.visitDate.localeCompare(a.visitDate);
          });
        setRecords(list);
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("medical_records listener error:", err.message);
        }
      }
    );

    const qPrescriptions = query(
      collection(db, "prescriptions"),
      where("patientId", "==", profile.uid)
    );
    const unsubRx = onSnapshot(
      qPrescriptions,
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<Prescription, "id">),
          id: d.id,
        }));
        setPrescriptions(list);
      },
      (err) => {
        if (err.code !== "permission-denied") {
          console.warn("prescriptions listener error:", err.message);
        }
      }
    );

    return () => {
      unsubRecords();
      unsubRx();
    };
  }, [profile?.uid]);

  const rxByRecordId = useMemo(() => {
    const map: Record<string, Prescription> = {};
    for (const rx of prescriptions) {
      map[rx.medicalRecordId] = rx;
    }
    return map;
  }, [prescriptions]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {records.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="document-text-outline" size={32} color="#94a3b8" />
          <Text style={styles.emptyTitle}>
            Belum Ada Riwayat Pemeriksaan & Resep
          </Text>
          <Text style={styles.emptyDesc}>
            Hasil diagnosis dokter beserta rincian obat resep Anda akan
            tersimpan secara otomatis di halaman ini.
          </Text>
        </View>
      ) : (
        records.map((rec) => {
          const rx = rxByRecordId[rec.id];
          return (
            <View key={rec.id} style={styles.card}>
              {/* Header Kunjungan, Poliklinik & Dokter */}
              <View style={styles.headerRow}>
                <View style={styles.clinicBadge}>
                  <Text style={styles.clinicBadgeText}>{rec.clinicName}</Text>
                </View>
                <Text style={styles.dateText}>
                  {formatReadableDate(rec.visitDate)}
                </Text>
              </View>

              <Text style={styles.doctorText}>
                Dokter yang Menangani: {rec.doctorName}
              </Text>

              <View style={styles.divider} />

              {/* Diagnosis & Catatan */}
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Diagnosis Utama</Text>
                <Text style={styles.diagnosisValue}>
                  {rec.diagnosis}{" "}
                  {rec.icd10Code ? `(ICD-10: ${rec.icd10Code})` : ""}
                </Text>
              </View>

              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Keluhan Utama</Text>
                <Text style={styles.fieldValue}>{rec.chiefComplaint}</Text>
              </View>

              {rec.doctorNotes ? (
                <View style={styles.notesBox}>
                  <Text style={styles.notesLabel}>Catatan & Edukasi Dokter:</Text>
                  <Text style={styles.notesValue}>{rec.doctorNotes}</Text>
                </View>
              ) : null}

              {/* Daftar Obat Resep */}
              <View style={styles.rxSection}>
                <Text style={styles.rxHeader}>
                  Daftar Obat yang Diresepkan ({rx?.items?.length || 0})
                </Text>

                {!rx || rx.items.length === 0 ? (
                  <Text style={styles.noRxText}>
                    Tidak ada resep obat pada kunjungan ini.
                  </Text>
                ) : (
                  rx.items.map((item) => (
                    <View key={item.itemId} style={styles.rxItem}>
                      <View style={styles.rxTopRow}>
                        <Text style={styles.rxMedName}>
                          {item.medicineName} • {item.dosage}
                        </Text>
                        <Text style={styles.rxMealTag}>
                          {MEAL_INSTRUCTION_LABELS[item.mealInstruction]}
                        </Text>
                      </View>
                      <Text style={styles.rxSchedule}>
                        {item.frequencyPerDay}x sehari ({item.durationDays}{" "}
                        hari) • Jam: {item.scheduleTimes.join(", ")}
                      </Text>
                      {item.notes ? (
                        <Text style={styles.rxNotes}>Catatan: {item.notes}</Text>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            </View>
          );
        })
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
  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: "800",
    color: "#1e293b",
  },
  emptyDesc: {
    marginTop: 6,
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  clinicBadge: {
    backgroundColor: "#e0f2fe",
    borderColor: "#7dd3fc",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  clinicBadgeText: {
    color: "#0369a1",
    fontSize: 12,
    fontWeight: "800",
  },
  dateText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  doctorText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
  },
  divider: {
    height: 1,
    backgroundColor: "#f1f5f9",
    marginVertical: 12,
  },
  fieldBlock: {
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
    textTransform: "uppercase",
  },
  diagnosisValue: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0284c7",
    marginTop: 2,
  },
  fieldValue: {
    fontSize: 13,
    color: "#1e293b",
    marginTop: 2,
  },
  notesBox: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
  },
  notesLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#92400e",
  },
  notesValue: {
    fontSize: 12,
    color: "#78350f",
    marginTop: 2,
    lineHeight: 18,
  },
  rxSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    gap: 8,
  },
  rxHeader: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
  },
  noRxText: {
    fontSize: 12,
    color: "#64748b",
    fontStyle: "italic",
  },
  rxItem: {
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  rxTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  rxMedName: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
  },
  rxMealTag: {
    fontSize: 11,
    fontWeight: "700",
    color: "#15803d",
    backgroundColor: "#dcfce7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rxSchedule: {
    fontSize: 12,
    color: "#475569",
    marginTop: 4,
    fontWeight: "600",
  },
  rxNotes: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
});
