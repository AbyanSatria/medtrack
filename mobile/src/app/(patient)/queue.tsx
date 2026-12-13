import React, { useEffect, useMemo, useState } from "react";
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
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/services/firebase";
import { useAuth } from "@/context/AuthContext";
import {
  cancelWaitingQueue,
  takeOnlineQueueTransaction,
} from "@/services/queueService";
import {
  addDaysToDateString,
  formatLocalDate,
  formatReadableDate,
  getDayOfWeekIndo,
  isValidBpjsNumber,
} from "@/utils/date";
import type { Clinic, DoctorSchedule, QueueItem } from "@/types/meditrack";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";
import { QueueStatusCard } from "@/components/QueueStatusCard";

export default function PatientOnlineQueueScreen() {
  const { profile } = useAuth();
  const today = formatLocalDate();

  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [myQueues, setMyQueues] = useState<QueueItem[]>([]);

  const [selectedClinicId, setSelectedClinicId] = useState<string>("");
  const [visitDate, setVisitDate] = useState<string>(today);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>("");

  const [useBpjsSimulasi, setUseBpjsSimulasi] = useState<boolean>(false);
  const [bpjsNumber, setBpjsNumber] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setUseBpjsSimulasi(profile.insuranceType === "bpjs_simulasi");
      setBpjsNumber(profile.bpjsNumber || "");
    }
  }, [profile]);

  // 1. Load Poliklinik Aktif
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "clinics"), (snap) => {
      const activeClinics = snap.docs
        .map((d) => ({ ...(d.data() as Omit<Clinic, "id">), id: d.id }))
        .filter((c) => c.isActive)
        .sort((a, b) => a.name.localeCompare(b.name));
      setClinics(activeClinics);
      if (activeClinics.length > 0 && !selectedClinicId) {
        setSelectedClinicId(activeClinics[0].id);
      }
    });
    return () => unsub();
  }, [selectedClinicId]);

  // 2. Load Jadwal Dokter berdasarkan Poliklinik terpilih (1 field equality)
  useEffect(() => {
    if (!selectedClinicId) {
      setSchedules([]);
      return;
    }
    const q = query(
      collection(db, "doctor_schedules"),
      where("clinicId", "==", selectedClinicId)
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<DoctorSchedule, "id">),
          id: d.id,
        }))
        .filter((s) => s.isActive);
      setSchedules(list);
    });
    return () => unsub();
  }, [selectedClinicId]);

  // 3. Pantau antrian milik pasien secara real-time
  useEffect(() => {
    if (!profile?.uid) return;
    const q = query(
      collection(db, "queues"),
      where("patientId", "==", profile.uid)
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as Omit<QueueItem, "id">), id: d.id }))
        .sort((a, b) => {
          const dCmp = b.visitDate.localeCompare(a.visitDate);
          if (dCmp !== 0) return dCmp;
          return b.queueNumber.localeCompare(a.queueNumber);
        });
      setMyQueues(list);
    });
    return () => unsub();
  }, [profile?.uid]);

  const selectedDayName = useMemo(
    () => getDayOfWeekIndo(visitDate),
    [visitDate]
  );

  const availableDoctors = useMemo(() => {
    return schedules
      .filter((s) => s.dayOfWeek === selectedDayName)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [schedules, selectedDayName]);

  useEffect(() => {
    if (availableDoctors.length > 0) {
      const exists = availableDoctors.some(
        (d) => d.doctorId === selectedDoctorId
      );
      if (!exists) {
        setSelectedDoctorId(availableDoctors[0].doctorId);
      }
    } else {
      setSelectedDoctorId("");
    }
  }, [availableDoctors, selectedDoctorId]);

  const handleTakeQueue = async () => {
    if (!profile) return;
    const clinic = clinics.find((c) => c.id === selectedClinicId);
    const docSched = availableDoctors.find(
      (d) => d.doctorId === selectedDoctorId
    );

    if (!clinic) {
      Alert.alert("Pilih Poliklinik", "Silakan pilih poliklinik tujuan.");
      return;
    }
    if (!docSched) {
      Alert.alert(
        "Dokter Belum Tersedia",
        `Tidak ada jadwal dokter aktif di ${clinic.name} pada hari ${selectedDayName}.`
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

    // Cegah duplikasi antrian aktif di poli & tanggal yang sama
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
        doctorId: docSched.doctorId,
        doctorName: docSched.doctorName,
        clinicId: clinic.id,
        clinicName: clinic.name,
        clinicCode: clinic.code,
        paymentMethod: useBpjsSimulasi ? "bpjs_simulasi" : "umum",
        bpjsNumber: useBpjsSimulasi ? bpjsNumber.trim() : null,
      });

      Alert.alert(
        "Nomor Antrian Diterbitkan!",
        `Nomor Antrian Anda: ${res.queueNumber}\nPoliklinik: ${clinic.name}\nDokter: ${docSched.doctorName}`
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

  const handleCancelQueue = (queueId: string) => {
    Alert.alert(
      "Batalkan Antrian?",
      "Apakah Anda yakin ingin membatalkan antrian ini?",
      [
        { text: "Tidak", style: "cancel" },
        {
          text: "Ya, Batalkan",
          style: "destructive",
          onPress: async () => {
            setCancellingId(queueId);
            try {
              await cancelWaitingQueue(queueId);
            } catch {
              Alert.alert("Gagal", "Tidak dapat membatalkan antrian.");
            } finally {
              setCancellingId(null);
            }
          },
        },
      ]
    );
  };

  const datePresets = [
    { label: "Hari Ini", value: today },
    { label: "Besok", value: addDaysToDateString(today, 1) },
    { label: "Lusa", value: addDaysToDateString(today, 2) },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Form Pendaftaran Antrian */}
      <View style={styles.formCard}>
        <Text style={styles.cardTitle}>Daftar Antrian Baru</Text>
        <Text style={styles.cardDesc}>
          Pilih poliklinik, tanggal kunjungan, dokter pemeriksa, dan jenis
          penjamin.
        </Text>

        {/* 1. Pilih Poliklinik */}
        <Text style={styles.label}>1. Pilih Poliklinik</Text>
        {clinics.length === 0 ? (
          <Text style={styles.emptyHint}>
            Belum ada Poliklinik aktif. Jalankan &quot;Generate Data Demo&quot; di Web
            Admin terlebih dahulu.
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
          2. Tanggal Kunjungan ({selectedDayName}, {formatReadableDate(visitDate)})
        </Text>
        <View style={styles.chipsWrap}>
          {datePresets.map((preset) => {
            const active = visitDate === preset.value;
            return (
              <TouchableOpacity
                key={preset.value}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setVisitDate(preset.value)}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {preset.label} ({preset.value.slice(5)})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 3. Pilih Dokter */}
        <Text style={styles.label}>
          3. Pilih Dokter yang Bertugas ({selectedDayName})
        </Text>
        {availableDoctors.length === 0 ? (
          <Text style={styles.emptyHint}>
            Tidak ada jadwal dokter terdaftar pada hari {selectedDayName} untuk
            poliklinik ini.
          </Text>
        ) : (
          <View style={{ gap: 8 }}>
            {availableDoctors.map((sched) => {
              const active = sched.doctorId === selectedDoctorId;
              return (
                <TouchableOpacity
                  key={sched.id}
                  style={[styles.doctorCard, active && styles.doctorCardActive]}
                  onPress={() => setSelectedDoctorId(sched.doctorId)}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.doctorName,
                        active && { color: "#0369a1" },
                      ]}
                    >
                      {sched.doctorName}
                    </Text>
                    <Text style={styles.doctorMeta}>
                      {sched.clinicName} • Jam {sched.startTime} -{" "}
                      {sched.endTime} WIB
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radioOuter,
                      active && { borderColor: "#0284c7" },
                    ]}
                  >
                    {active ? <View style={styles.radioInner} /> : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* 4. Penjamin */}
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

      {/* Pantau Daftar Antrian Saya */}
      <View style={styles.listSection}>
        <Text style={styles.sectionTitle}>
          Daftar & Status Antrian Saya ({myQueues.length})
        </Text>
        {myQueues.length === 0 ? (
          <Text style={styles.emptyHint}>
            Anda belum memiliki riwayat pendaftaran antrian.
          </Text>
        ) : (
          myQueues.map((q) => (
            <QueueStatusCard
              key={q.id}
              queue={q}
              onCancel={handleCancelQueue}
              cancelling={cancellingId === q.id}
            />
          ))
        )}
      </View>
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
    paddingBottom: 36,
    gap: 20,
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
  doctorCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
  },
  doctorCardActive: {
    borderColor: "#0284c7",
    backgroundColor: "#f0f9ff",
  },
  doctorName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
  },
  doctorMeta: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#94a3b8",
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#0284c7",
  },
  bpjsBox: {
    marginTop: 16,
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
  listSection: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  emptyHint: {
    fontSize: 12,
    color: "#64748b",
    fontStyle: "italic",
  },
});
