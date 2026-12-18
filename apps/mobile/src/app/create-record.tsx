import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import IzinYokEkrani from '../giris/IzinYokEkrani';
import { RENK } from '../giris/tema';
import { izinVarMi } from '../oturum/izin';
import { cancelTodayReminder } from '../notifications/daily-reminder';
import { useNotificationPrompt } from '../notifications/NotificationPromptProvider';
import { fetchIsActive } from '../oturum/membership';
import { useOturum } from '../oturum/OturumSaglayici';
import RecordForm from '../records/RecordForm';
import type { SaveResult } from '../records/record-rules';
import { saveEntry } from '../records/save-entry';
import { saveEntryTags } from '../records/save-entry-tags';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';
import { showToast } from '../ui/toast';

const TAGS_FAILED_MESSAGE = 'Kayıt kaydedildi, etiketler eklenemedi. Düzenleyerek yeniden deneyebilirsin.';

type PermissionState = 'checking' | 'allowed' | 'denied' | 'passive' | 'error';

// Kaydet: kaydı yazar; başarıda "Kaydedildi" der ve Akış'a döner, yeni kayıt listenin en üstünde görünür (AC5).
// Hatada form açık kalır, metin korunur (AC6).
// 01 · GNL-7.2-T1: başarıda bildirim izni penceresi tetiklenir (gerekirse kökteki pencere açılır).
// 41 · GNL-1.14-T2: etiketler kayıttan sonra yazılır; yazılamazsa kayıt yine başarılıdır, kullanıcı uyarılır.

// Native başlık kapalı; sekme dışı ekran zemini ve cam üst çubuk (kapat solda). Kaydet, formun içinde sağ üsttedir.
function Frame({ children }: { children: ReactNode }) {
  return (
    <StackScene>
      <ScreenTopBar title="Yeni kayıt" backIcon="close" backLabel="Kapat" />
      {children}
    </StackScene>
  );
}

// Kayıt oluşturma ekranı. Forma yalnızca oturum açmış ve gunluk/entries/create izni olan
// kullanıcı girer (AC1). Karar veritabanındaki izinden gelir; rol adına bakılmaz.
// Asıl koruma gunluk.entries RLS'indedir, buradaki kontrol yalnızca arayüz içindir.
// 04 · GNL-4.2-T1: pasif katılımcı forma bir bağlantıyla gelse bile yazamaz; ekran bunu söyler.
export default function CreateRecordScreen() {
  const { cikisYap, kullanici } = useOturum();
  const userId = kullanici?.id ?? null;
  const [state, setState] = useState<PermissionState>('checking');
  const [attempt, setAttempt] = useState(0);
  const { requestNotificationPrompt } = useNotificationPrompt();

  const handleSave = useCallback(
    async (record: Parameters<typeof saveEntry>[0], tags: string[]): Promise<SaveResult> => {
      const result = await saveEntry(record);
      if (result.ok) {
        const tagsResult = tags.length > 0 ? await saveEntryTags(record.id, tags) : { ok: true };
        showToast(tagsResult.ok ? 'Kaydedildi' : TAGS_FAILED_MESSAGE, tagsResult.ok ? undefined : 5000);
        router.dismissTo('/');
        void cancelTodayReminder();
        requestNotificationPrompt();
      }
      return result;
    },
    [requestNotificationPrompt],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([izinVarMi('entries', 'create'), userId ? fetchIsActive(userId) : Promise.resolve(true)])
      .then(([allowed, active]) => {
        if (cancelled) return;
        if (!allowed) setState('denied');
        else setState(active ? 'allowed' : 'passive');
      })
      .catch((error: unknown) => {
        // Hata yutulmaz, kaydedilir; kullanıcıya iç ayrıntı gösterilmez.
        console.error('Kayıt izni kontrol edilemedi', error);
        if (!cancelled) setState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, userId]);

  const retry = useCallback(() => {
    setState('checking');
    setAttempt((n) => n + 1);
  }, []);

  if (state === 'checking') {
    return (
      <Frame>
        <View style={styles.center}>
          <ActivityIndicator color={RENK.metin} />
        </View>
      </Frame>
    );
  }

  // Tam ekran bilgilendirme ekranı kendi güvenli alanını uygular; geri için sistem hareketi yeterli.
  if (state === 'denied') {
    return <IzinYokEkrani tur="yazma-izni-yok" onCikis={() => void cikisYap()} />;
  }

  if (state === 'passive') {
    return (
      <Frame>
        <View style={styles.center}>
          <GlassView variant="flat" radius={14} style={styles.notice}>
            <Text style={styles.noticeText}>Programdan ayrıldığın için yeni kayıt bırakamazsın. Eski kayıtların Günlük’te duruyor.</Text>
          </GlassView>
          <GlassButton label="Günlük’e dön" onPress={() => router.replace('/')} />
        </View>
      </Frame>
    );
  }

  if (state === 'error') {
    return (
      <Frame>
        <View style={styles.center}>
          <GlassView variant="flat" radius={14} style={styles.notice}>
            <Text style={styles.noticeText}>İzin kontrolü yapılamadı. Bağlantını kontrol edip tekrar dene.</Text>
          </GlassView>
          <GlassButton label="Tekrar dene" onPress={retry} />
        </View>
      </Frame>
    );
  }

  // Form kendi üst çubuğunu çizer (Kaydet sağ üstte).
  return (
    <StackScene>
      <RecordForm title="Yeni kayıt" onSave={handleSave} />
    </StackScene>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    gap: 16,
    padding: 24,
  },
  notice: { padding: 14 },
  noticeText: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.metin },
});
