import React, { useState } from "react";
import { Platform, Text, TextInput, TouchableOpacity, View } from "react-native";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import {
  formatLocalDate,
  formatReadableDate,
  parseDateString,
} from "@/utils/date";
import { createResponsiveStyles } from "@/utils/responsive";

export function DatePickerField({
  value,
  onChange,
  minimumDate,
  maximumDate,
  placeholder = "Pilih tanggal",
}: {
  value: string; // "YYYY-MM-DD"
  onChange: (nextDate: string) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  placeholder?: string;
}) {
  const [showPicker, setShowPicker] = useState(false);

  const handlePickerChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === "android") {
      setShowPicker(false);
    }
    if (event.type === "set" && selectedDate) {
      onChange(formatLocalDate(selectedDate));
    }
  };

  if (Platform.OS === "web") {
    return (
      <TextInput
        style={styles.webInput}
        value={value}
        placeholder="YYYY-MM-DD"
        onChangeText={onChange}
      />
    );
  }

  return (
    <View>
      <TouchableOpacity
        style={styles.button}
        onPress={() => setShowPicker((prev) => !prev)}
      >
        <Ionicons name="calendar-outline" size={18} color="#0284c7" />
        <Text style={styles.valueText}>
          {value ? formatReadableDate(value) : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#64748b" />
      </TouchableOpacity>

      {showPicker ? (
        <View style={styles.pickerWrap}>
          <DateTimePicker
            value={parseDateString(value)}
            mode="date"
            display={Platform.OS === "ios" ? "spinner" : "default"}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={handlePickerChange}
          />
          {Platform.OS === "ios" ? (
            <TouchableOpacity
              style={styles.iosDoneBtn}
              onPress={() => setShowPicker(false)}
            >
              <Text style={styles.iosDoneText}>Selesai</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = createResponsiveStyles({
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: "#ffffff",
  },
  valueText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: "#0f172a",
  },
  webInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
  pickerWrap: {
    marginTop: 6,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
  },
  iosDoneBtn: {
    alignItems: "center",
    paddingVertical: 10,
    backgroundColor: "#0284c7",
  },
  iosDoneText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
});
