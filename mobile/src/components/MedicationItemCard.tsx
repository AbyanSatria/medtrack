import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  MEAL_INSTRUCTION_LABELS,
  type MealInstruction,
  type MedicationLog,
} from "@/types/meditrack";
import { createResponsiveStyles } from "@/utils/responsive";

const MEAL_BADGE_COLORS: Record<
  MealInstruction,
  { bg: string; border: string; text: string }
> = {
  before_meal: { bg: "#fef3c7", border: "#fcd34d", text: "#b45309" },
  after_meal: { bg: "#dcfce7", border: "#86efac", text: "#15803d" },
  with_meal: { bg: "#e0e7ff", border: "#a5b4fc", text: "#4338ca" },
};

export function MedicationItemCard({
  log,
  onMarkTaken,
  updating = false,
}: {
  log: MedicationLog;
  onMarkTaken: (log: MedicationLog) => void;
  updating?: boolean;
}) {
  const isTaken = log.status === "taken";
  const mealColors = MEAL_BADGE_COLORS[log.mealInstruction];

  return (
    <View style={[styles.card, isTaken && styles.cardTaken]}>
      <View style={styles.headerRow}>
        <View style={styles.timePill}>
          <Ionicons name="time-outline" size={15} color="#0284c7" />
          <Text style={styles.timeText}>{log.scheduledTime}</Text>
        </View>

        <View
          style={[
            styles.mealBadge,
            {
              backgroundColor: mealColors.bg,
              borderColor: mealColors.border,
            },
          ]}
        >
          <Text style={[styles.mealBadgeText, { color: mealColors.text }]}>
            {MEAL_INSTRUCTION_LABELS[log.mealInstruction]}
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={[styles.medTitle, isTaken && styles.medTitleTaken]}>
          {log.medicineName} • {log.dosage}
        </Text>
        <Text style={styles.freqText}>
          Frekuensi: {log.frequencyPerDay}x sehari
        </Text>
        {log.doctorName || log.clinicName ? (
          <Text style={styles.doctorMeta}>
            Diresepkan oleh: {log.doctorName || "Dokter"}{" "}
            {log.clinicName ? `(${log.clinicName})` : ""}
          </Text>
        ) : null}
      </View>

      <View style={styles.actionRow}>
        {isTaken ? (
          <View style={styles.takenDoneBadge}>
            <Ionicons name="checkmark-circle" size={18} color="#15803d" />
            <Text style={styles.takenDoneText}>Sudah Diminum</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.takeButton}
            onPress={() => onMarkTaken(log)}
            disabled={updating}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color="#ffffff"
            />
            <Text style={styles.takeButtonText}>
              {updating ? "Menyimpan..." : "Sudah Diminum"}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = createResponsiveStyles({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 10,
  },
  cardTaken: {
    backgroundColor: "#f8fafc",
    borderColor: "#bbf7d0",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#f0f9ff",
    borderWidth: 1,
    borderColor: "#bae6fd",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timeText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0369a1",
  },
  mealBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  mealBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  body: {
    marginTop: 10,
    gap: 3,
  },
  medTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  medTitleTaken: {
    color: "#475569",
  },
  freqText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  doctorMeta: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  actionRow: {
    marginTop: 12,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  takeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#0284c7",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  takeButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  takenDoneBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#dcfce7",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  takenDoneText: {
    color: "#15803d",
    fontSize: 13,
    fontWeight: "700",
  },
});
