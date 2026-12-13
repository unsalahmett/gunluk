import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnaButon, UyariKutusu } from '../giris/GirisBilesenleri';
import IzinYokEkrani from '../giris/IzinYokEkrani';
import { RENK } from '../giris/tema';
import { izinVarMi } from '../oturum/izin';
import { fetchIsActive } from '../oturum/membership';
import { useOturum } from '../oturum/OturumSaglayici';
import RecordForm from '../records/RecordForm';
import RecordHeader from '../records/RecordHeader';
import type { SaveResult } from '../records/record-rules';
import { saveEntry } from '../records/save-entry';
import { showToast } from '../ui/toast';

type PermissionState = 'checking' | 'allowed' | 'denied' | 'passive' | 'error';

// Kaydet: kaydı yazar; başarıda "Kaydedildi" der ve Akış'a döner, yeni kayıt listenin en üstünde görünür (AC5).
// Hatada form açık kalır, metin korunur (AC6).
async function handleSave(record: Parameters<typeof saveEntry>[0]): Promise<SaveResult> {
  const result = await saveEntry(record);
  if (result.ok) {
    showToast('Kaydedildi');
    router.dismissTo('/');
  }
  return result;
}

// Native başlık kapalı; kapat (X) düğmeli kendi başlığımızı çiziyoruz (üst güvenli alan bir kez uygulanır; alt boşluğu RecordForm yönetir).
function Frame({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.frame} edges={['top']}>
      <RecordHeader title="Yeni kayıt" />
      {children}
    </SafeAreaView>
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
          <UyariKutusu>Programdan ayrıldığın için yeni kayıt bırakamazsın. Eski kayıtların Kayıtlarım’da duruyor.</UyariKutusu>
          <AnaButon baslik="Kayıtlarım’a dön" onPress={() => router.replace('/records')} />
        </View>
      </Frame>
    );
  }

  if (state === 'error') {
    return (
      <Frame>
        <View style={styles.center}>
          <UyariKutusu>İzin kontrolü yapılamadı. Bağlantını kontrol edip tekrar dene.</UyariKutusu>
          <AnaButon baslik="Tekrar dene" onPress={retry} />
        </View>
      </Frame>
    );
  }

  return (
    <Frame>
      <RecordForm onSave={handleSave} />
    </Frame>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
    backgroundColor: RENK.zemin,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    gap: 16,
    padding: 24,
  },
});
