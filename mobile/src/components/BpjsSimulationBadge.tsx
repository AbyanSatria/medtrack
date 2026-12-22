import React from "react";
import { Text, View } from "react-native";
import type { InsuranceType } from "@/types/meditrack";
import { createResponsiveStyles } from "@/utils/responsive";

export function BpjsSimulationBadge({
  method,
  bpjsNumber,
  compact = false,
}: {
  method: InsuranceType;
  bpjsNumber?: string | null;
  compact?: boolean;
}) {
  if (method === "bpjs_simulasi") {
    return (
      <View style={styles.bpjsWrap}>
        <View style={styles.bpjsPill}>
          <Text style={styles.bpjsPillText}>Simulasi BPJS</Text>
        </View>
        {!compact ? (
          <View style={styles.disclaimerPill}>
            <Text style={styles.disclaimerText}>
              Mode Simulasi BPJS - Non-Integrasi
            </Text>
          </View>
        ) : null}
        {bpjsNumber && !compact ? (
          <Text style={styles.bpjsNumber}>No. Dummy: {bpjsNumber}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.umumPill}>
      <Text style={styles.umumPillText}>Pasien Umum</Text>
    </View>
  );
}

const styles = createResponsiveStyles({
  bpjsWrap: {
    alignItems: "flex-start",
    gap: 4,
  },
  bpjsPill: {
    backgroundColor: "#dcfce7",
    borderColor: "#86efac",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  bpjsPillText: {
    color: "#166534",
    fontSize: 11,
    fontWeight: "700",
  },
  disclaimerPill: {
    backgroundColor: "#fef3c7",
    borderColor: "#fcd34d",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  disclaimerText: {
    color: "#92400e",
    fontSize: 10,
    fontWeight: "700",
  },
  bpjsNumber: {
    fontSize: 11,
    color: "#475569",
    fontFamily: "monospace",
  },
  umumPill: {
    backgroundColor: "#f1f5f9",
    borderColor: "#cbd5e1",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  umumPillText: {
    color: "#334155",
    fontSize: 11,
    fontWeight: "600",
  },
});
