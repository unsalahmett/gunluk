import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { formatDateTime } from './resolutions-query';
import type { MessageSectionsState } from './use-request-message-sections';

type Props = {
  // Mesajları RequestDetail useRequestMessageSections ile bir kez okur; "Eklenen bilgi" de aynı sonucu kullanır.
  state: MessageSectionsState;
  onRetry: () => void;
};

/**
 * Talep detayındaki "Sorumlunun notu" (CU-z8r3fee5bw): talep sahibi dışındaki birinin yazdığı, çözüm olarak
 * işaretlenmemiş son mesaj; yazan ve zamanıyla. Seçim kuralı messages/latest-note.ts'te.
 * - Not da çözüm de yoksa "Henüz yanıt yok".
 * - Yalnız çözüm varsa kart çizilmez; çözüm durum kutusundaki Çözüm bölümünde (RequestResolutions).
 * Kimin göreceğine RLS (can_see_request) karar verir; burada isOwner kontrolü yok.
 */
export default function RequestNote({ state, onRetry }: Props) {
  if (state.status === 'ready' && state.sections.note.kind === 'resolution-only') {
    return null;
  }

  return (
    <View style={styles.card}>
      <Text style={styles.heading} accessibilityRole="header">
        Sorumlunun notu
      </Text>
      {state.status === 'loading' ? (
        <ActivityIndicator color={RENK.metin} accessibilityLabel="Not yükleniyor" style={styles.loading} />
      ) : state.status === 'error' ? (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            Not yüklenemedi.
          </Text>
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel="Tekrar dene"
            style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
          >
            <Text style={styles.retryText}>Tekrar dene</Text>
          </Pressable>
        </View>
      ) : state.sections.note.kind === 'note' ? (
        <View style={styles.item}>
          <Text style={styles.meta}>
            <Text style={styles.name}>{state.sections.note.message.senderName}</Text>
            {` · ${state.sections.note.message.roleLabel} · ${formatDateTime(state.sections.note.message.createdAt)}`}
          </Text>
          <Text style={styles.body}>{state.sections.note.message.body}</Text>
        </View>
      ) : (
        <Text style={styles.empty}>Henüz yanıt yok</Text>
      )}
    </View>
  );
}

// Dokunma alanı en az 44 px (erişilebilirlik).
const MIN_TOUCH_SIZE = 44;

// Kart RequestDetail'deki styles.card ile aynı; başlık Ekler kartındaki gibi.
const styles = StyleSheet.create({
  card: { padding: 16, gap: 10, borderRadius: 22, backgroundColor: RENK.yuzey },
  heading: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  loading: { alignSelf: 'flex-start' },
  item: { gap: 4 },
  meta: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  name: { fontFamily: FONT.semibold, color: RENK.metin },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.metin },
  empty: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  errorBox: { gap: 6 },
  errorText: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.hata },
  retry: { alignSelf: 'flex-start', minHeight: MIN_TOUCH_SIZE, justifyContent: 'center' },
  retryText: { fontFamily: FONT.bold, fontSize: 15, color: RENK.metin },
  pressed: { opacity: 0.6 },
});
