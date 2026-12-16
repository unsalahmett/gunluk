// 01 · GNL-7.2-T1: "Şimdi değil" denince bildirim izni penceresi 7 gün gösterilmez.
// Bitiş zamanı cihaz düzeyinde saklanır (hesaba bağlı değil): aynı telefonda hesap değişse de bekleme sürer.
import AsyncStorage from '@react-native-async-storage/async-storage';

const SNOOZE_KEY = 'notifications.promptSnoozeUntil';
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

/** Bekleme sürüyorsa true. Okunamazsa hata kaydedilir ve false döner (pencere gösterilebilir). */
export async function isPromptSnoozed(now: number = Date.now()): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(SNOOZE_KEY);
    if (raw === null) return false;
    const until = Number(raw);
    return Number.isFinite(until) && now < until;
  } catch (error: unknown) {
    console.error('Bildirim izni bekleme süresi okunamadı', error);
    return false;
  }
}

/** Pencereyi bugünden 7 gün sonrasına kadar gizler. */
export async function snoozePromptForSevenDays(now: number = Date.now()): Promise<void> {
  try {
    await AsyncStorage.setItem(SNOOZE_KEY, String(now + SNOOZE_MS));
  } catch (error: unknown) {
    console.error('Bildirim izni bekleme süresi kaydedilemedi', error);
  }
}
