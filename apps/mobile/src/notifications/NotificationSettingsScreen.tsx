import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Switch, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { useOturum } from '../oturum/OturumSaglayici';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { CARD_SHADOW } from '../ui/card-shadow';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import StatusMessage from '../ui/StatusMessage';
import { showToast } from '../ui/toast';
import { syncDailyReminders } from './daily-reminder';
import { fetchNotificationPreferences, savePreference } from './notification-preferences';
import type { PreferenceKey } from './preference-rules';
import { PUSH_SUPPORTED, readPermission, registerDeviceIfGranted } from './push-registration';

const ROWS: { key: PreferenceKey; label: string; hint: string; testID: string }[] = [
  {
    key: 'entryReminders',
    label: 'Kayıt hatırlatması',
    hint: 'Program günlerinde, o gün kayıt bırakmadıysan akşam hatırlatılırsın.',
    testID: 'notifications-entry-reminders',
  },
  {
    key: 'requestNotifications',
    label: 'Talep bildirimleri',
    hint: 'Talebine yanıt geldiğinde, üstlenildiğinde ve çözüldüğünde haber alırsın.',
    testID: 'notifications-request-notifications',
  },
];

/** Telefonun bildirim izni verilmiş mi? Ayarlardan dönülünce yeniden okunur. Desteklenmeyen platformda null. */
function usePermissionGranted(): boolean | null {
  const [granted, setGranted] = useState<boolean | null>(null);
  useEffect(() => {
    if (!PUSH_SUPPORTED) return;
    let alive = true;
    const read = () =>
      void readPermission().then((result) => {
        if (alive) setGranted(result.granted);
      });
    read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);
  return granted;
}

/**
 * 07 · GNL-7.5-T2 · BİLDİRİMLER: Profil'den açılır. İki anahtar (Kayıt hatırlatması, Talep bildirimleri); değişiklik anında
 * kaydedilir, Kaydet düğmesi yoktur. Bağlantı yoksa anahtar değişmez ve "Bağlantı gelince tekrar dene." çıkar.
 * Telefon izni kapalıysa üstte uyarı kutusu ve "Telefon ayarlarını aç" düğmesi görünür.
 */
export default function NotificationSettingsScreen() {
  const { kullanici } = useOturum();
  const userId = kullanici?.id ?? null;
  const { data, failed, reload } = useAsyncData(useCallback(() => fetchNotificationPreferences(), []));
  // Bu oturumda başarıyla kaydedilen değerler; sunucudan okunanın üstüne biner.
  const [saved, setSaved] = useState<Partial<Record<PreferenceKey, boolean>>>({});
  // Kaydedilmekte olan anahtarlar: yavaş ağda bir anahtar beklerken öbürüne dokunulabilir; aynı anahtara iki kez dokunulamaz.
  const [saving, setSaving] = useState<ReadonlySet<PreferenceKey>>(new Set());
  const granted = usePermissionGranted();

  // İzin ayarlardan sonradan açılınca cihaz hemen bildirim için kaydedilir ve hatırlatmalar kurulur; uygulamanın
  // yeniden başlamasını ya da 5 dakikalık eşitlemeyi beklemez.
  const previousGranted = useRef<boolean | null>(null);
  useEffect(() => {
    if (previousGranted.current === false && granted === true) {
      void registerDeviceIfGranted();
      if (userId !== null) void syncDailyReminders(userId);
    }
    previousGranted.current = granted;
  }, [granted, userId]);

  async function toggle(key: PreferenceKey, current: boolean) {
    if (saving.has(key)) return;
    const next = !current;
    setSaving((previous) => new Set(previous).add(key));
    const result = await savePreference(key, next);
    setSaving((previous) => {
      const rest = new Set(previous);
      rest.delete(key);
      return rest;
    });
    if (!result.ok) {
      // Anahtar değişmez: değer yalnız kayıt başarılıysa güncellenir.
      showToast(result.failure === 'offline' ? 'Bağlantı gelince tekrar dene.' : 'Tercihin kaydedilemedi. Tekrar dene.');
      return;
    }
    setSaved((previous) => ({ ...previous, [key]: next }));
    showToast('Tercihin kaydedildi');
    // Kayıt hatırlatması değişince telefondaki kurulu hatırlatmalar hemen yenilenir (kapalıysa silinir).
    if (key === 'entryReminders' && userId !== null) void syncDailyReminders(userId);
  }

  async function openSettings() {
    try {
      await Linking.openSettings();
    } catch (error: unknown) {
      console.error('Telefon ayarları açılamadı', error);
      showToast('Ayarlar açılamadı. Telefonun ayarlarından bildirim iznini aç.');
    }
  }

  return (
    <StackScene>
      <ScreenTopBar title="Bildirimler" />
      {data === null && failed ? (
        <StatusMessage
          testID="notifications-error"
          title="Tercihlerin yüklenemedi"
          body="Bağlantını kontrol edip tekrar dene."
          actionLabel="Tekrar dene"
          onAction={reload}
          icon="wifi-off"
        />
      ) : data === null ? (
        <ActivityIndicator color={RENK.metin} accessibilityLabel="Bildirim tercihleri yükleniyor" style={styles.loading} />
      ) : (
        <View style={styles.content}>
          {granted === false ? (
            <GlassView variant="flat" radius={18} style={styles.notice}>
              <View testID="notifications-permission-notice" accessibilityRole="alert" style={styles.noticeBody}>
                <Text style={styles.noticeText}>
                  Telefonunda Günlük için bildirim izni kapalı. Açana kadar tercihlerin olsa da bildirim almazsın.
                </Text>
                <GlassButton
                  testID="notifications-open-settings"
                  variant="clear"
                  height={44}
                  label="Telefon ayarlarını aç"
                  onPress={() => void openSettings()}
                  icon={<Icon name="bell" color={RENK.metin} size={18} />}
                />
              </View>
            </GlassView>
          ) : null}
          <View style={styles.card}>
            {ROWS.map((row, index) => {
              const value = saved[row.key] ?? data[row.key];
              return (
                <Pressable
                  key={row.key}
                  testID={row.testID}
                  onPress={() => void toggle(row.key, value)}
                  accessibilityRole="switch"
                  accessibilityLabel={row.label}
                  accessibilityHint={row.hint}
                  accessibilityState={{ checked: value, busy: saving.has(row.key) }}
                  style={[styles.row, index > 0 && styles.rowDivider]}
                >
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{row.label}</Text>
                    <Text style={styles.rowHint}>{row.hint}</Text>
                  </View>
                  <Switch
                    value={value}
                    onValueChange={() => void toggle(row.key, value)}
                    trackColor={{ false: RENK.kenar, true: RENK.turuncuKoyu }}
                    thumbColor={RENK.yuzey}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </StackScene>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 16 },
  notice: { padding: 16 },
  noticeBody: { gap: 12 },
  noticeText: { fontFamily: FONT.medium, fontSize: 15, lineHeight: 22, color: RENK.metin },
  card: { borderRadius: 18, backgroundColor: RENK.yuzey, ...CARD_SHADOW },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 14 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: RENK.cizgi },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  rowHint: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19, color: RENK.ikincil },
});
