import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import { isImageMimeType } from './attachment-format';
import AttachmentList from './AttachmentList';
import {
  createAttachmentUrls,
  fetchRequestAttachments,
  type RequestAttachment,
} from './request-attachments-query';
import Text from '../../ui/AppText';

type Props = {
  requestId: string;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; attachments: RequestAttachment[]; imageUrls: Map<string, string> };

/**
 * Talep detayındaki "Ekler" bölümü (GNL-2.2-T4). Talebin kendi eklerini okur ve AttachmentList ile
 * gösterir (önizleme, tam ekran, dosya açma). Talebin eki yoksa hiçbir şey çizmez.
 * Yetkisi olmayan kişiye veritabanı satır da imzalı adres de vermez; arayüz yalnızca hatayı gösterir.
 */
export default function RequestAttachments({ requestId }: Props) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  // Her artışta ekler yeniden istenir ("Tekrar dene").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    (async () => {
      const attachments = await fetchRequestAttachments(requestId);
      const imagePaths = attachments
        .filter((attachment) => isImageMimeType(attachment.mimeType))
        .map((attachment) => attachment.storagePath);
      const imageUrls = await createAttachmentUrls(imagePaths);
      if (!stale) setLoadState({ status: 'ready', attachments, imageUrls });
    })().catch((error: unknown) => {
      // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
      console.error('Talep ekleri okunamadı', error);
      if (!stale) setLoadState({ status: 'error' });
    });
    return () => {
      stale = true;
    };
  }, [requestId, attempt]);

  function retry() {
    setLoadState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  if (loadState.status === 'loading') {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={RENK.metin} accessibilityLabel="Ekler yükleniyor" />
      </View>
    );
  }

  if (loadState.status === 'error') {
    return (
      <View style={styles.container}>
        <Text accessibilityRole="alert" style={styles.error}>
          Ekler yüklenemedi.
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

  const { attachments, imageUrls } = loadState;
  if (attachments.length === 0) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.heading} accessibilityRole="header">
        Ekler
      </Text>
      <AttachmentList attachments={attachments} imageUrls={imageUrls} />
    </View>
  );
}

// Dokunma alanı en az 44 px (erişilebilirlik; giriş ekranında da aynı kural, #46).
const MIN_TOUCH_SIZE = 48;

const styles = StyleSheet.create({
  container: { gap: 10, padding: 16, borderRadius: 22, backgroundColor: RENK.yuzey },
  heading: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  error: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
    fontFamily: FONT.semibold,
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  retry: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: 24,
    backgroundColor: RENK.yuzey,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { fontFamily: FONT.bold, fontSize: 15, color: RENK.metin },
  pressed: { opacity: 0.7 },
});
