import { Alert, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  MEAL_INSTRUCTION_LABELS,
  type MedicationLog,
} from "@/types/meditrack";
import { parseLocalDateTime } from "@/utils/date";

const ANDROID_CHANNEL_ID = "meditrack-medication-reminders";
let androidChannelReady = false;

// Konfigurasi agar notifikasi lokal tetap tampil saat aplikasi sedang dibuka (foreground)
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Abaikan jika environment tidak mendukung notification handler
}

async function ensureAndroidChannel(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  if (androidChannelReady) return true;

  try {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Pengingat Jadwal Minum Obat",
      importance: Notifications.AndroidImportance.MAX,
    });
    androidChannelReady = true;
    return true;
  } catch {
    // Beberapa versi Expo Go Android melempar NPE di ExpoNotificationChannelManager;
    // fallback aman menggunakan channel default sistem agar notifikasi tetap jalan.
    androidChannelReady = false;
    return false;
  }
}

export async function requestMedicationNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") {
    return false;
  }

  // Inisialisasi channel Android secara terpisah agar tidak memblokir request permission
  await ensureAndroidChannel();

  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) {
      return true;
    }

    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch (err) {
    console.warn("Notification permission check failed:", err);
    return false;
  }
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

  try {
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

      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: "Pengingat Obat MediTrack",
            body: messageBody,
            sound: true,
            data: {
              logId: log.id,
              prescriptionId: log.prescriptionId,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDate,
            ...(Platform.OS === "android" && androidChannelReady
              ? { channelId: ANDROID_CHANNEL_ID }
              : {}),
          },
        });
        scheduledCount++;
      } catch {
        // Lewati jika OS membatasi exact alarm untuk satu jadwal tertentu
      }
    }

    return scheduledCount;
  } catch (err) {
    console.warn("Sync pending medication notifications failed:", err);
    return 0;
  }
}

/**
 * Fitur Demo Presentasi: Mengirimkan notifikasi lokal dalam 5 detik.
 * Dilengkapi fallback aman untuk Android di Expo Go.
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
  const body = `Waktunya Minum Obat: ${medName} ${dosage} (${mealLabel})`;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Pengingat Obat MediTrack",
        body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        repeats: false,
        ...(Platform.OS === "android" && androidChannelReady
          ? { channelId: ANDROID_CHANNEL_ID }
          : {}),
      },
    });
    return true;
  } catch {
    // Fallback aman: kirim notifikasi lokal instan setelah 5 detik
    setTimeout(async () => {
      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: "Pengingat Obat MediTrack",
            body,
            sound: true,
          },
          trigger: null,
        });
      } catch {
        Alert.alert("Pengingat Obat MediTrack", body);
      }
    }, 5000);
    return true;
  }
}

/**
 * Mengirim notifikasi lokal instan ke Pasien ketika sisa antrian <= 3 pasien lagi.
 * Disimpan penanda di AsyncStorage per queueId agar hanya berbunyi 1x (tidak spam).
 */
export async function notifyQueueApproaching(params: {
  queueId: string;
  queueNumber: string;
  clinicName: string;
  currentCalledQueue: string;
  remaining: number;
}): Promise<boolean> {
  if (Platform.OS === "web") return false;

  const storageKey = `meditrack_notified_near_${params.queueId}`;
  try {
    const alreadySent = await AsyncStorage.getItem(storageKey);
    if (alreadySent === "1") return false;

    const granted = await requestMedicationNotificationPermission();
    const title = `Bersiap! Antrian ${params.queueNumber} Sebentar Lagi`;
    const body = `Panggilan ${params.clinicName} sudah di nomor ${params.currentCalledQueue} (kurang ${params.remaining} pasien lagi). Segera menuju Rumah Sakit!`;

    await AsyncStorage.setItem(storageKey, "1");

    if (granted) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
        },
        trigger: null,
      });
    } else {
      Alert.alert(title, body);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Mengirim notifikasi lokal instan saat nomor antrian pasien sendiri sedang dipanggil.
 */
export async function notifyQueueCalledNow(params: {
  queueId: string;
  queueNumber: string;
  clinicName: string;
  doctorName?: string | null;
}): Promise<boolean> {
  if (Platform.OS === "web") return false;

  const storageKey = `meditrack_notified_called_${params.queueId}`;
  try {
    const alreadySent = await AsyncStorage.getItem(storageKey);
    if (alreadySent === "1") return false;

    const granted = await requestMedicationNotificationPermission();
    const title = `Giliran Anda Dipanggil! (${params.queueNumber})`;
    const body = `Nomor antrian ${params.queueNumber} di ${params.clinicName} sedang dipanggil${
      params.doctorName ? ` oleh ${params.doctorName}` : ""
    }. Silakan segera masuk ke ruang periksa.`;

    await AsyncStorage.setItem(storageKey, "1");

    if (granted) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
        },
        trigger: null,
      });
    } else {
      Alert.alert(title, body);
    }
    return true;
  } catch {
    return false;
  }
}
