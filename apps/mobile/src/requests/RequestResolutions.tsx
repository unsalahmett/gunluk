import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Icon from '../ui/Icon';
import { fetchResolutions, formatDateTime, type Resolution } from './resolutions-query';
import { useRequestChanges } from './use-request-changes';
import Text from '../ui/AppText';

type Props = {
  requestId: string;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; resolutions: Resolution[] };

/**
 * Talep detayındaki "Çözüm" içeriği (27 · GNL-2.8-T1). 35 · GNL-2.R3'ten beri kesik çizgili kutuyu
 * RequestStatusBox çizer; bu bileşen kutunun içindeki "✓ Çözüm" başlığını ve çözümleri çizer.
 * - AC2: Çözümler "Çözüm" başlığıyla; her birinde yazanın adı, rolü ve tarih-saati. Birden fazlaysa hepsi.
 *   Çözümü kim yazdıysa onun adı görünür.
 * - Hiç çözüm yoksa hiçbir şey çizilmez (durum mesajını kutu yazar); yüklenirken de yer kaplamaz.
 * - Ekran her öne geldiğinde çözümler yeniden okunur; ekran açıkken yeni çözüm anlık güncellemeyle gelir.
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

  // Anlık güncelleme (GNL-2.6-T4, GNL-2.10 AC7): bir mesaj çözüm olarak işaretlenince ya da işaret kalkınca
  // bölüm sessizce yeniden okunur. Başarısızsa son okunan çözümler ekranda kalır (hata kaydedilir).
  // Üst üste gelen olaylarda geç dönen eski cevap yenisinin üstüne yazmasın diye sıra numarası tutulur.
  const liveSeq = useRef(0);
  useRequestChanges(
    `request_id=eq.${requestId}`,
    () => {
      const seq = ++liveSeq.current;
      fetchResolutions(requestId).then(
        (resolutions) => {
          if (seq === liveSeq.current) setLoadState({ status: 'ready', resolutions });
        },
        (error: unknown) => {
          console.error('Talebin çözümleri anlık güncellemede okunamadı', error);
        },
      );
    },
    'request_messages',
  );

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
  if (resolutions.length === 0) {
    return null;
  }
  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Icon name="check" color={RENK.metin} size={20} bold />
        <Text style={styles.heading} accessibilityRole="header">
          Çözüm
        </Text>
      </View>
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

// Dokunma alanı en az 44 px (erişilebilirlik).
const MIN_TOUCH_SIZE = 44;

// Kesik çizgili kutu RequestStatusBox'ta; burada yalnız içerik.
const styles = StyleSheet.create({
  section: { gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 24, color: RENK.metin },
  item: { gap: 4 },
  meta: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  name: { fontFamily: FONT.semibold, color: RENK.metin },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.metin },
  errorBox: { gap: 6 },
  errorText: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.hata },
  retry: {
    alignSelf: 'flex-start',
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: 'center',
  },
  retryText: { fontFamily: FONT.bold, fontSize: 15, color: RENK.metin },
  pressed: { opacity: 0.6 },
});
