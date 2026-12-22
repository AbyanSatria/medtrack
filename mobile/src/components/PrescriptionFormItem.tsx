import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  FREQUENCY_TIME_PRESETS,
  MEAL_INSTRUCTION_LABELS,
  type MealInstruction,
  type PrescriptionItem,
} from "@/types/meditrack";
import { createResponsiveStyles } from "@/utils/responsive";

export function PrescriptionFormItem({
  index,
  item,
  canRemove,
  onChange,
  onRemove,
}: {
  index: number;
  item: PrescriptionItem;
  canRemove: boolean;
  onChange: (updated: PrescriptionItem) => void;
  onRemove: () => void;
}) {
  const handleFrequencySelect = (freq: number) => {
    const preset = FREQUENCY_TIME_PRESETS[freq] || ["08:00"];
    onChange({
      ...item,
      frequencyPerDay: freq,
      scheduleTimes: [...preset],
    });
  };

  const handleScheduleTimeChange = (slotIdx: number, val: string) => {
    const nextTimes = [...item.scheduleTimes];
    nextTimes[slotIdx] = val;
    onChange({
      ...item,
      scheduleTimes: nextTimes,
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Obat #{index + 1}</Text>
        {canRemove ? (
          <TouchableOpacity onPress={onRemove} style={styles.deleteBtn}>
            <Ionicons name="trash-outline" size={16} color="#e11d48" />
            <Text style={styles.deleteText}>Hapus</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.row2}>
        <View style={{ flex: 1.5 }}>
          <Text style={styles.label}>Nama Obat *</Text>
          <TextInput
            style={styles.input}
            placeholder="Misal: Amoxicillin / Paracetamol"
            value={item.medicineName}
            onChangeText={(t) => onChange({ ...item, medicineName: t })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Dosis *</Text>
          <TextInput
            style={styles.input}
            placeholder="500 mg"
            value={item.dosage}
            onChangeText={(t) => onChange({ ...item, dosage: t })}
          />
        </View>
      </View>

      <Text style={styles.label}>Frekuensi Minum per Hari</Text>
      <View style={styles.chipsRow}>
        {[1, 2, 3, 4].map((freq) => {
          const active = item.frequencyPerDay === freq;
          return (
            <TouchableOpacity
              key={freq}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => handleFrequencySelect(freq)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {freq}x Sehari
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.label}>Aturan Makan</Text>
      <View style={styles.chipsRow}>
        {(
          ["before_meal", "after_meal", "with_meal"] as MealInstruction[]
        ).map((meal) => {
          const active = item.mealInstruction === meal;
          return (
            <TouchableOpacity
              key={meal}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onChange({ ...item, mealInstruction: meal })}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {MEAL_INSTRUCTION_LABELS[meal]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.label}>
        Jam Minum Obat (Otomatis terisi, dapat diubah dokter • HH:mm)
      </Text>
      <View style={styles.timesRow}>
        {item.scheduleTimes.map((timeVal, idx) => (
          <TextInput
            key={idx}
            style={styles.timeInput}
            value={timeVal}
            placeholder="07:00"
            maxLength={5}
            onChangeText={(val) => handleScheduleTimeChange(idx, val)}
          />
        ))}
      </View>

      <View style={styles.row2}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Durasi (Hari) *</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={String(item.durationDays)}
            onChangeText={(val) => {
              const num = parseInt(val.replace(/\D/g, ""), 10);
              onChange({
                ...item,
                durationDays: Number.isNaN(num) ? 1 : Math.min(num, 30),
              });
            }}
          />
        </View>
        <View style={{ flex: 2 }}>
          <Text style={styles.label}>Catatan Tambahan</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Habiskan / bila demam"
            value={item.notes}
            onChangeText={(t) => onChange({ ...item, notes: t })}
          />
        </View>
      </View>
    </View>
  );
}

const styles = createResponsiveStyles({
  card: {
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    marginBottom: 12,
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0369a1",
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#ffe4e6",
  },
  deleteText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#e11d48",
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginTop: 2,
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
    marginTop: 4,
  },
  row2: {
    flexDirection: "row",
    gap: 10,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
  },
  chipActive: {
    backgroundColor: "#0284c7",
    borderColor: "#0284c7",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },
  chipTextActive: {
    color: "#ffffff",
  },
  timesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  timeInput: {
    width: 74,
    textAlign: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#7dd3fc",
    borderRadius: 8,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: "700",
    color: "#0369a1",
  },
});
