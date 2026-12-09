import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IkincilButon } from '../../giris/GirisBilesenleri';
import { RENK } from '../../giris/tema';
import RequestForm from '../../requests/RequestForm';
import type { RequestType } from '../../requests/request-types';
import { fetchRequestTypes } from '../../requests/request-types-query';
import { createDeviceRequestSubmitter } from '../../requests/submit';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; types: RequestType[] };

// Yeni talep ekranı: talep formu (GNL-2.1-T4). Talepler sekmesindeki "Talep oluştur" ile açılır.
// Tür ve alt tür listesi tablodan okunur.
// "Gönder" ekleri yükleyip talebi kaydeder (GNL-2.1-T6); başarıda takip numarası görünür ve "Taleplerim'e dön"
// ile Taleplerim listesine dönülür (liste ekrana dönünce yeniden okunur, talep "Açık" görünür).
export default function NewRequestScreen() {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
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

  if (loadState.status === 'loading') {
    return (
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <ActivityIndicator color={RENK.metin} />
      </SafeAreaView>
    );
  }

  if (loadState.status === 'error') {
    return (
      <SafeAreaView style={[styles.screen, styles.centered]}>
        <View style={styles.error}>
          <BackButton />
          <Text style={styles.errorTitle}>Talep türleri yüklenemedi</Text>
          <Text style={styles.errorText}>Bağlantını kontrol edip tekrar dene.</Text>
          <IkincilButon baslik="Tekrar dene" onPress={retry} />
        </View>
      </SafeAreaView>
    );
  }

  const types = loadState.types;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <BackButton />
      </View>
      <RequestForm types={types} onSubmit={submitter} onDone={() => router.replace('/requests')} />
    </SafeAreaView>
  );
}

function BackButton() {
  function goBack() {
    // Bağlantıyla doğrudan açıldıysa geri gidilecek ekran yoktur; Talepler sekmesine gidilir.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/requests');
    }
  }

  return (
    <Pressable style={styles.back} onPress={goBack} accessibilityRole="button">
      <Text style={styles.backText}>‹ Taleplerim</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: RENK.zemin },
  centered: { justifyContent: 'center', padding: 24 },
  header: { paddingHorizontal: 16 },
  back: { alignSelf: 'flex-start', minHeight: 44, minWidth: 44, justifyContent: 'center' },
  backText: { fontSize: 16, color: '#1565c0' },
  error: { gap: 12 },
  errorTitle: { fontSize: 18, fontWeight: '700', color: RENK.metin, textAlign: 'center' },
  errorText: { fontSize: 14, color: RENK.ikincil, textAlign: 'center' },
});
