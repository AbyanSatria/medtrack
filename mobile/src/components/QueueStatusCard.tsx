import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  QUEUE_STATUS_LABELS,
  type QueueItem,
  type QueueStatus,
} from "@/types/meditrack";
import { BpjsSimulationBadge } from "@/components/BpjsSimulationBadge";
import { formatReadableDate } from "@/utils/date";
import { createResponsiveStyles } from "@/utils/responsive";

const STATUS_COLORS: Record<
  QueueStatus,
  { bg: string; border: string; text: string }
> = {
  waiting: { bg: "#fef3c7", border: "#fcd34d", text: "#92400e" },
  called: { bg: "#e0f2fe", border: "#7dd3fc", text: "#0369a1" },
  in_progress: { bg: "#e0e7ff", border: "#a5b4fc", text: "#3730a3" },
  completed: { bg: "#dcfce7", border: "#86efac", text: "#166534" },
  cancelled: { bg: "#ffe4e6", border: "#fda4af", text: "#be123c" },
};

export function QueueStatusCard({
  queue,
  onCancel,
  cancelling = false,
  currentCalledQueue,
  remainingAhead,
}: {
  queue: QueueItem;
  onCancel?: (queueId: string) => void;
  cancelling?: boolean;
  currentCalledQueue?: string | null;
  remainingAhead?: number | null;
}) {
  const palette = STATUS_COLORS[queue.status];
  const isAlmostTurn =
    queue.status === "waiting" &&
    typeof remainingAhead === "number" &&
    remainingAhead > 0 &&
    remainingAhead <= 3;
  const showLiveTracker =
    queue.status === "waiting" &&
    Boolean(currentCalledQueue) &&
    typeof remainingAhead === "number" &&
    remainingAhead > 0;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.labelSmall}>NOMOR ANTRIAN</Text>
          <Text style={styles.queueNumber}>{queue.queueNumber}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: palette.bg, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.statusText, { color: palette.text }]}>
            {QUEUE_STATUS_LABELS[queue.status]}
          </Text>
        </View>
      </View>

      {queue.status === "called" ? (
        <View style={styles.callAlert}>
          <Ionicons name="megaphone" size={16} color="#0369a1" />
          <Text style={styles.callAlertText}>
            Nomor Anda sedang dipanggil! Silakan menuju {queue.clinicName}.
          </Text>
        </View>
      ) : null}

      {isAlmostTurn ? (
        <View style={styles.nearTurnAlert}>
          <Ionicons name="notifications" size={16} color="#9a3412" />
          <Text style={styles.nearTurnAlertText}>
            Segera menuju Rumah Sakit! Panggilan saat ini:{" "}
            {currentCalledQueue} (kurang {remainingAhead} pasien lagi).
          </Text>
        </View>
      ) : showLiveTracker ? (
        <View style={styles.liveTrackerPill}>
          <Ionicons name="radio-outline" size={15} color="#0369a1" />
          <Text style={styles.liveTrackerText}>
            Sedang dipanggil di poli: {currentCalledQueue} • Sisa{" "}
            {remainingAhead} pasien lagi
          </Text>
        </View>
      ) : null}

      <View style={styles.divider} />

      <View style={styles.infoGrid}>
        <View style={styles.infoRow}>
          <Ionicons name="business-outline" size={16} color="#0284c7" />
          <Text style={styles.infoKey}>Poliklinik:</Text>
          <Text style={styles.infoVal}>{queue.clinicName}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="medkit-outline" size={16} color="#0284c7" />
          <Text style={styles.infoKey}>Dokter Pemeriksa:</Text>
          <Text
            style={[
              styles.infoVal,
              !queue.doctorName && { color: "#b45309", fontStyle: "italic" },
            ]}
          >
            {queue.doctorName || "Menunggu Penetapan Admin"}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="calendar-outline" size={16} color="#64748b" />
          <Text style={styles.infoKey}>Tanggal Kunjungan:</Text>
          <Text style={styles.infoVal}>
            {formatReadableDate(queue.visitDate)}
          </Text>
        </View>
      </View>

      {queue.initialComplaint ? (
        <View style={styles.complaintBox}>
          <Text style={styles.complaintLabel}>Keluhan / Gejala Awal:</Text>
          <Text style={styles.complaintText}>{queue.initialComplaint}</Text>
        </View>
      ) : null}

      <View style={styles.footerRow}>
        <BpjsSimulationBadge
          method={queue.paymentMethod}
          bpjsNumber={queue.bpjsNumber}
        />

        {onCancel && queue.status === "waiting" ? (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => onCancel(queue.id)}
            disabled={cancelling}
          >
            <Text style={styles.cancelBtnText}>
              {cancelling ? "Membatalkan..." : "Batalkan"}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = createResponsiveStyles({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  labelSmall: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748b",
    letterSpacing: 0.6,
  },
  queueNumber: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0284c7",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
  },
  callAlert: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#e0f2fe",
    borderRadius: 10,
    padding: 10,
  },
  callAlertText: {
    flex: 1,
    color: "#0369a1",
    fontSize: 12,
    fontWeight: "700",
  },
  nearTurnAlert: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ffedd5",
    borderColor: "#fdba74",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  nearTurnAlertText: {
    flex: 1,
    color: "#9a3412",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
  },
  liveTrackerPill: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#f0f9ff",
    borderColor: "#bae6fd",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  liveTrackerText: {
    flex: 1,
    color: "#0369a1",
    fontSize: 12,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: "#f1f5f9",
    marginVertical: 12,
  },
  infoGrid: {
    gap: 8,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  infoKey: {
    fontSize: 13,
    color: "#64748b",
  },
  infoVal: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  footerRow: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  complaintBox: {
    marginTop: 10,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    padding: 10,
  },
  complaintLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  complaintText: {
    marginTop: 3,
    fontSize: 12,
    color: "#1e293b",
    lineHeight: 18,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fda4af",
    backgroundColor: "#fff1f2",
  },
  cancelBtnText: {
    color: "#e11d48",
    fontSize: 12,
    fontWeight: "700",
  },
});
