import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { formatDateTime } from '../../utils/format-date-time';
import AttachmentList from '../attachments/AttachmentList';
import { fetchRequestMessages, type RequestMessage } from './request-messages-query';

type Props = {
  requestId: string;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; messages: RequestMessage[]; imageUrls: Map<string, string> };

/**
 * Talep detayındaki "Mesajlar" bölümü (25 · GNL-2.10-T3). Mesajlar eskiden yeniye; her mesajda
 * gönderenin adı, rolü, tarih-saati, metni ve ekleri görünür. Bölüm kendi hatasını gösterir;
 * mesajlar okunamazsa detayın geri kalanı açık kalır.
 */
export default function RequestMessages({ requestId }: Props) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  // Her artışta mesajlar yeniden istenir ("Tekrar dene").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    fetchRequestMessages(requestId).then(
      ({ messages, imageUrls }) => {
        if (!stale) setLoadState({ status: 'ready', messages, imageUrls });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talep mesajları okunamadı', error);
        if (!stale) setLoadState({ status: 'error' });
      },
    );
    return () => {
      stale = true;
    };
  }, [requestId, attempt]);

  function retry() {
    setLoadState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading} accessibilityRole="header">
        Mesajlar
      </Text>
      {loadState.status === 'loading' ? (
        <ActivityIndicator color={RENK.metin} accessibilityLabel="Mesajlar yükleniyor" />
      ) : loadState.status === 'error' ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            Mesajlar yüklenemedi.
          </Text>
          <Pressable
            onPress={retry}
            accessibilityRole="button"
            accessibilityLabel="Tekrar dene"
            style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
          >
            <Text style={styles.retryText}>Tekrar dene</Text>
          </Pressable>
        </>
      ) : loadState.messages.length === 0 ? (
        <Text style={styles.empty}>Henüz mesaj yok</Text>
      ) : (
        loadState.messages.map((message) => (
          <MessageItem
            key={message.id}
            message={message}
            imageUrls={loadState.imageUrls}
          />
        ))
      )}
    </View>
  );
}

function MessageItem({
  message,
  imageUrls,
}: {
  message: RequestMessage;
  imageUrls: Map<string, string>;
}) {
  return (
    <View style={styles.message}>
      <View style={styles.header}>
        <Text style={styles.sender}>{message.senderName}</Text>
      </View>
      <Text style={styles.meta}>
        {message.roleLabel} · {formatDateTime(message.createdAt)}
      </Text>
      <Text style={styles.body} selectable>
        {message.body}
      </Text>
      <AttachmentList attachments={message.attachments} imageUrls={imageUrls} />
    </View>
  );
}

// Dokunma alanı en az 44 px (erişilebilirlik; giriş ekranında da aynı kural, #46).
const MIN_TOUCH_SIZE = 48;

const styles = StyleSheet.create({
  container: { gap: 10, marginTop: 16 },
  heading: { fontSize: 16, fontWeight: '700', color: RENK.metin },
  empty: { fontSize: 13, color: RENK.ikincil },
  message: {
    gap: 6,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: RENK.kenar,
    backgroundColor: RENK.yuzey,
  },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sender: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: RENK.metin },
  meta: { fontSize: 13, color: RENK.ikincil },
  body: { fontSize: 15, color: RENK.metin },
  error: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    overflow: 'hidden',
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  retry: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: RENK.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { fontSize: 15, fontWeight: '600', color: RENK.metin },
  pressed: { opacity: 0.7 },
});
