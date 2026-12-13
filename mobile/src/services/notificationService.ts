import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import {
  MEAL_INSTRUCTION_LABELS,
  type MedicationLog,
} from "@/types/meditrack";
import { parseLocalDateTime } from "@/utils/date";

const ANDROID_CHANNEL_ID = "meditrack-medication-reminders";

// Konfigurasi agar notifikasi lokal tetap tampil saat aplikasi sedang dibuka (foreground)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestMedicationNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") {
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Pengingat Jadwal Minum Obat",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#0284c7",
      sound: "default",
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) {
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/**
 * Menjadwalkan ulang seluruh notifikasi lokal untuk medication_logs berstatus "pending"
 * yang waktunya masih di masa depan.
 * Format: "Waktunya Minum Obat: [Nama Obat] [Dosis] ([Sebelum/Sesudah Makan])"
 */
export async function syncPendingMedicationNotifications(
  logs: MedicationLog[]
): Promise<number> {
  if (Platform.OS === "web") return 0;

  const granted = await requestMedicationNotificationPermission();
  if (!granted) return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = Date.now();
  const upcomingPending = logs
    .filter((log) => log.status === "pending")
    .map((log) => ({
      log,
      triggerDate: parseLocalDateTime(log.scheduledDate, log.scheduledTime),
    }))
    .filter(
      (entry): entry is { log: MedicationLog; triggerDate: Date } =>
        entry.triggerDate !== null && entry.triggerDate.getTime() > now + 3000
    )
    .sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime())
    // Batasi maksimal 50 jadwal terdekat agar aman terhadap kuota OS iOS (64 lokal notif)
    .slice(0, 50);

  let scheduledCount = 0;
  for (const { log, triggerDate } of upcomingPending) {
    const mealText = MEAL_INSTRUCTION_LABELS[log.mealInstruction];
    const messageBody = `Waktunya Minum Obat: ${log.medicineName} ${log.dosage} (${mealText})`;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Pengingat Obat MediTrack",
        body: messageBody,
        sound: "default",
        data: {
          logId: log.id,
          prescriptionId: log.prescriptionId,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: Platform.OS === "android" ? ANDROID_CHANNEL_ID : undefined,
      },
    });
    scheduledCount++;
  }

  return scheduledCount;
}

/**
 * Fitur Demo Presentasi: Mengirimkan notifikasi lokal dalam 5 detik.
 */
export async function scheduleDemoNotificationIn5Seconds(
  sampleLog?: MedicationLog
): Promise<boolean> {
  if (Platform.OS === "web") return false;

  const granted = await requestMedicationNotificationPermission();
  if (!granted) return false;

  const mealLabel = sampleLog
    ? MEAL_INSTRUCTION_LABELS[sampleLog.mealInstruction]
    : "Sesudah Makan";
  const medName = sampleLog ? sampleLog.medicineName : "Paracetamol";
  const dosage = sampleLog ? sampleLog.dosage : "500 mg";

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Pengingat Obat MediTrack",
      body: `Waktunya Minum Obat: ${medName} ${dosage} (${mealLabel})`,
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      repeats: false,
      channelId: Platform.OS === "android" ? ANDROID_CHANNEL_ID : undefined,
    },
  });

  return true;
}
