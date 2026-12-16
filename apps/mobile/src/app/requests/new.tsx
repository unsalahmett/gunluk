import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { useNotificationPrompt } from '../../notifications/NotificationPromptProvider';
import RequestForm from '../../requests/RequestForm';
import type { RequestType } from '../../requests/request-types';
import { fetchRequestTypes } from '../../requests/request-types-query';
import { createDeviceRequestSubmitter } from '../../requests/submit';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import GlassButton from '../../ui/glass/GlassButton';
import ScreenTopBar from '../../ui/ScreenTopBar';
import StackScene from '../../ui/StackScene';
import { showToast } from '../../ui/toast';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; types: RequestType[] };

// Yeni talep ekranı: talep formu (GNL-2.1-T4). Talepler sekmesindeki "Talep oluştur" ile açılır.
// Tür ve alt tür listesi tablodan okunur.
// "Talebi oluştur" ekleri yükleyip talebi kaydeder (GNL-2.1-T6). 33 · GNL-2.R1: gönderilince bu ekranın yerine
// talep detayı açılır ve "Talebin gönderildi · takip numarası" bildirimi çıkar; detaydan geri dönülünce
// Taleplerim listesine gelinir (liste ekrana dönünce yeniden okunur, talep "Açık" görünür).
export default function NewRequestScreen() {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const { requestNotificationPrompt } = useNotificationPrompt();
  // Tek örnek: yüklenmiş ekler "Tekrar dene"de yeniden yüklenmesin.
  const [submitter] = useState(createDeviceRequestSubmitter);

  // Her artışta liste yeniden istenir ("Tekrar dene").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    fetchRequestTypes().then(
      (types) => {
        if (!stale) setLoadState({ status: 'ready', types });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talep türleri okunamadı', error);
        if (!stale) setLoadState({ status: 'error' });
      },
    );
    return () => {
      stale = true;
    };
  }, [attempt]);

  function retry() {
    setLoadState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  function goBack() {
    // Bağlantıyla doğrudan açıldıysa geri gidilecek ekran yoktur; Talepler sekmesine gidilir.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/my-requests');
    }
  }

  if (loadState.status === 'loading') {
    return (
      <StackScene>
        <ScreenTopBar title="Yeni talep" backLabel="Kapat" onBack={goBack} />
        <View style={styles.centered}>
          <ActivityIndicator color={RENK.metin} accessibilityLabel="Talep türleri yükleniyor" />
        </View>
      </StackScene>
    );
  }

  if (loadState.status === 'error') {
    return (
      <StackScene>
        <ScreenTopBar title="Yeni talep" backLabel="Kapat" onBack={goBack} />
        <View style={[styles.centered, styles.error]}>
          <Text style={styles.errorTitle}>Talep türleri yüklenemedi</Text>
          <Text style={styles.errorText}>Bağlantını kontrol edip tekrar dene.</Text>
          <GlassButton label="Tekrar dene" variant="clear" height={48} onPress={retry} />
        </View>
      </StackScene>
    );
  }

  return (
    <StackScene>
      <RequestForm
        types={loadState.types}
        onSubmit={submitter}
        onBack={goBack}
        onSubmitted={({ requestId, trackingNo }) => {
          // Bildirim kökte tutulur; ekran değişse de detayda görünür.
          showToast(`Talebin gönderildi · ${trackingNo}`, 4000);
          router.replace({ pathname: '/requests/[id]', params: { id: requestId } });
          // 01 · GNL-7.2-T1: başarıda bildirim izni penceresi tetiklenir.
          requestNotificationPrompt();
        }}
      />
    </StackScene>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', padding: 24 },
  error: { gap: 12, alignItems: 'center' },
  errorTitle: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin, textAlign: 'center' },
  errorText: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
});
