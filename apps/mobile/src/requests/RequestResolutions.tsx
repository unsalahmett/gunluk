import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RENK } from '../giris/tema';
import { fetchResolutions, formatDateTime, type Resolution } from './resolutions-query';

type Props = {
  requestId: string;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; resolutions: Resolution[] };

/**
 * Talep detayının en üstündeki "Çözüm" bölümü (27 · GNL-2.8-T1).
 * - AC2: Çözümler "Çözüm" başlığıyla; her birinde yazanın adı, rolü ve tarih-saati. Birden fazlaysa hepsi.
 *   Çözümü kim yazdıysa onun adı görünür.
 * - AC3: Hiç çözüm yoksa (talep hiç "Yanıtlandı" olmadıysa) bölüm çizilmez; yüklenirken de yer kaplamaz.
 * - Ekran her öne geldiğinde çözümler yeniden okunur. Anlık güncelleme (ekran açıkken yeni çözümün
 *   kendiliğinden gelmesi) Supabase Realtime ister; veritabanında açık değil, PR'da TL'ye soruldu.
 */
export default function RequestResolutions({ requestId }: Props) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });

  // Çözümleri okur. Dönen fonksiyon, ekran kapanınca ya da yeni istek başlayınca eski cevabı yok saydırır.
  const load = useCallback(() => {
    let stale = false;
    fetchResolutions(requestId).then(
      (resolutions) => {
        if (!stale) setLoadState({ status: 'ready', resolutions });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talebin çözümleri okunamadı', error);
        if (!stale) setLoadState({ status: 'error' });
      },
    );
    return () => {
      stale = true;
    };
  }, [requestId]);

  // Ekran her öne geldiğinde (ilk açılış dahil) yeniden okunur.
  useFocusEffect(load);

  function retry() {
    setLoadState({ status: 'loading' });
    load();
  }

  if (loadState.status === 'loading') {
    // Çözüm olmayabilir; yüklenirken bölümün yeri açılıp kapanmasın diye hiçbir şey çizilmez.
    return null;
  }

  if (loadState.status === 'error') {
    return (
      <View style={styles.errorBox}>
        <Text accessibilityRole="alert" style={styles.errorText}>
          Çözüm yüklenemedi.
        </Text>
        <Pressable
          onPress={retry}
          accessibilityRole="button"
          accessibilityLabel="Tekrar dene"
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <Text style={styles.retryText}>Tekrar dene</Text>
        </Pressable>
      </View>
    );
  }

  const { resolutions } = loadState;
  if (resolutions.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        Çözüm
      </Text>
      {resolutions.map((resolution) => (
        <View key={resolution.id} style={styles.item}>
          <Text style={styles.meta}>
            <Text style={styles.name}>{resolution.senderName}</Text>
            {` · ${resolution.senderRole} · ${formatDateTime(resolution.createdAt)}`}
          </Text>
          <Text style={styles.body}>{resolution.body}</Text>
        </View>
      ))}
    </View>
  );
}

const GREEN = '#1f6b3a';

// Dokunma alanı en az 44 px (erişilebilirlik).
const MIN_TOUCH_SIZE = 44;

const styles = StyleSheet.create({
  section: {
    marginTop: 8,
    padding: 12,
    gap: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3a9a5b',
    backgroundColor: '#eef8f1',
  },
  heading: { fontSize: 16, fontWeight: '700', color: GREEN },
  item: { gap: 4 },
  meta: { fontSize: 13, color: RENK.ikincil },
  name: { fontWeight: '600', color: RENK.metin },
  body: { fontSize: 15, color: RENK.metin },
  errorBox: { marginTop: 8, gap: 6 },
  errorText: { fontSize: 14, color: RENK.hata },
  retry: {
    alignSelf: 'flex-start',
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: 'center',
  },
  retryText: { fontSize: 15, color: '#1565c0' },
  pressed: { opacity: 0.6 },
});
