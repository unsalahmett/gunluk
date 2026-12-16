// 01 · GNL-7.2-T1: Expo push token'ını alır ve cihazı hesaba bağlar (gunluk.register_push_device).
// Bildirimi alma, dokunma yönlendirmesi ve tercihler bu dosyada değil (GNL-7.3, GNL-7.5).
//
// Not: iOS'ta token için Apple, Android'de FCM kimlik bilgilerinin EAS'e yüklenmiş olması gerekir. Kimlik bilgisi
// yoksa, simülatörde ya da ağ yokken token alınamaz; bu hata kaydedilir, kullanıcıya gösterilmez.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from '../lib/supabase';

const TOKEN_KEY = 'notifications.lastPushToken';
const UNREGISTER_TIMEOUT_MS = 3000;
const CHANNEL_ID = 'default';

/** Bildirim yalnız gerçek mobil platformlarda çalışır. */
export const PUSH_SUPPORTED = Platform.OS === 'ios' || Platform.OS === 'android';

function readProjectId(): string | null {
  const extra: unknown = Constants.expoConfig?.extra;
  if (typeof extra !== 'object' || extra === null) return null;
  const eas: unknown = (extra as { eas?: unknown }).eas;
  if (typeof eas !== 'object' || eas === null) return null;
  const projectId: unknown = (eas as { projectId?: unknown }).projectId;
  return typeof projectId === 'string' && projectId.length > 0 ? projectId : null;
}

/** Android 13+ izin penceresi, kanal oluşmadan açılmaz; bu yüzden izin ve token'dan önce çağrılır. */
export async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Genel',
      importance: AndroidImportance.DEFAULT,
    });
  } catch (error: unknown) {
    console.error('Bildirim kanalı oluşturulamadı', error);
  }
}

/** İzin verilmişse true. Okunamazsa hata kaydedilir ve false döner. */
export async function readPermission(): Promise<{ granted: boolean; canAskAgain: boolean }> {
  try {
    const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    return { granted, canAskAgain };
  } catch (error: unknown) {
    console.error('Bildirim izni okunamadı', error);
    return { granted: false, canAskAgain: false };
  }
}

// Aynı anda iki kayıt çağrısı (örn. giriş + kayıt sonrası) tek işe indirilir.
let inFlight: Promise<boolean> | null = null;

/**
 * İzin verilmiş olmalıdır. Token'ı alır, sunucuya yazar ve son token'ı saklar (çıkışta silinebilsin); token değişmişse eskisini best-effort siler.
 * Başarıda true; hata kaydedilir, fırlatılmaz.
 */
export function registerDevice(): Promise<boolean> {
  if (!PUSH_SUPPORTED) return Promise.resolve(false);
  if (inFlight) return inFlight;
  inFlight = doRegister().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

// Token yenilenmişse eski token'ı (yalnız o anki kullanıcıya aitse) siler; hata yalnız kaydedilir, sonucu etkilemez.
async function removeOldTokenBestEffort(newToken: string): Promise<void> {
  try {
    const oldToken = await AsyncStorage.getItem(TOKEN_KEY);
    if (oldToken === null || oldToken === newToken) return;
    const { error } = await supabase.schema('gunluk').rpc('unregister_push_device', { p_token: oldToken });
    if (error) console.error('Eski bildirim token\'ı silinemedi', error);
  } catch (error: unknown) {
    console.error('Eski bildirim token\'ı silinirken beklenmeyen hata', error);
  }
}

async function doRegister(): Promise<boolean> {
  try {
    const projectId = readProjectId();
    if (projectId === null) {
      console.error('Bildirim cihazı kaydedilemedi: app.json içinde extra.eas.projectId yok');
      return false;
    }
    await ensureNotificationChannel();
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase
      .schema('gunluk')
      .rpc('register_push_device', { p_token: token, p_platform: Platform.OS === 'ios' ? 'ios' : 'android' });
    if (error) {
      console.error('Cihaz bildirim için hesaba bağlanamadı', error);
      return false;
    }
    await removeOldTokenBestEffort(token);
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return true;
  } catch (error: unknown) {
    // Token alınamadı (FCM kimlik bilgisi yok, simülatör, ağ yok) ya da saklanamadı. Uygulama etkilenmez.
    console.error('Bildirim token\'ı alınamadı ya da kaydedilemedi', error);
    return false;
  }
}

/** İzin zaten verilmişse sessizce kaydeder; verilmemişse hiçbir şey yapmaz. */
export async function registerDeviceIfGranted(): Promise<void> {
  if (!PUSH_SUPPORTED) return;
  const { granted } = await readPermission();
  if (granted) await registerDevice();
}

/** Sistem izin penceresini açar; izin verilirse cihazı kaydeder. İzin verildiyse true. */
export async function requestPermissionAndRegister(): Promise<boolean> {
  try {
    await ensureNotificationChannel();
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return false;
    await registerDevice();
    return true;
  } catch (error: unknown) {
    console.error('Bildirim izni istenemedi', error);
    return false;
  }
}

/** Saklı token'ı sunucudan siler. Yalnız RPC `error` olmadan dönerse (ya da saklı token yoksa) true; fırlatmaz. */
async function removeStoredTokenOnServer(): Promise<boolean> {
  try {
    // Süren kayıt varsa bitmesi beklenir; yoksa çıkıştan sonra yeni token saklanıp eski hesapta kalabilir.
    await inFlight;
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token === null) return true;
    const { error } = await supabase.schema('gunluk').rpc('unregister_push_device', { p_token: token });
    if (error) {
      console.error('Cihazın bildirim kaydı silinemedi', error);
      return false;
    }
    return true;
  } catch (error: unknown) {
    console.error('Cihazın bildirim kaydı silinirken beklenmeyen hata', error);
    return false;
  }
}

/**
 * Çıkıştan hemen önce çağrılır (oturum açıkken, çünkü RPC oturumla çalışır). Süren kaydı bekler, saklı token'ı sunucudan siler.
 * Toplam en fazla 3 sn bekler; hata ya da zaman aşımı çıkışı engellemez, yalnız kaydedilir. Fırlatmaz.
 * Silme yalnız RPC hatasız dönerse başarılıdır ve saklı token temizlenir. Aksi hâlde (hata, zaman aşımı) saklı token kalır
 * ve telefon eski token'a giden bildirimi almasın diye cihazın push kaydı kapatılır. Sunucudaki satırın temizliği
 * 7.3 gönderen tarafında DeviceNotRegistered ile yapılacak.
 */
export async function unregisterStoredDevice(): Promise<void> {
  if (!PUSH_SUPPORTED) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let success = false;
  try {
    const timeout = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => {
        console.error('Cihazın bildirim kaydı silinirken zaman aşımı; çıkışa devam ediliyor');
        resolve(false);
      }, UNREGISTER_TIMEOUT_MS);
    });
    success = await Promise.race([removeStoredTokenOnServer(), timeout]);
  } catch (error: unknown) {
    console.error('Cihazın bildirim kaydı silinirken beklenmeyen hata', error);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
  try {
    if (success) {
      await AsyncStorage.removeItem(TOKEN_KEY);
    } else {
      await Notifications.unregisterForNotificationsAsync();
    }
  } catch (error: unknown) {
    console.error('Çıkış sonrası bildirim temizliği yapılamadı', error);
  }
}
