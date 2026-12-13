import type { DayOfWeek } from "@/types/meditrack";

/**
 * Mengembalikan tanggal lokal format "YYYY-MM-DD" (aman terhadap zona waktu WIB/WITA/WIT).
 */
export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Menambahkan N hari pada string tanggal "YYYY-MM-DD" dan mengembalikan "YYYY-MM-DD".
 */
export function addDaysToDateString(dateStr: string, daysToAdd: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + daysToAdd);
  return formatLocalDate(dt);
}

/**
 * Mengembalikan nama hari bahasa Indonesia dari string tanggal "YYYY-MM-DD".
 */
export function getDayOfWeekIndo(dateStr: string): DayOfWeek {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const map: DayOfWeek[] = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
  ];
  return map[dt.getDay()];
}

/**
 * Format tanggal ramah baca, misal "13 Desember 2026".
 */
export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Mengubah nilai Firestore Timestamp / ISO string menjadi milidetik untuk sorting di sisi klien.
 */
export function toMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === "object" && value !== null && "toMillis" in value) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}
