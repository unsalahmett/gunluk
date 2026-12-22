import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { formatDateTime } from './resolutions-query';
import type { MessageSectionsState } from './use-request-message-sections';

type Props = {
  // Mesajları RequestDetail useRequestMessageSections ile bir kez okur; "Sorumlunun notu" da aynı sonucu kullanır.
  state: MessageSectionsState;
};

/**
 * Talep kartında açıklamanın altındaki "Eklenen bilgi" (CU-z8r3fee5bw): talep sahibinin "Bilgi ekle" ile
 * yazdığı, çözüm olarak işaretlenmemiş mesajları eskiden yeniye, zamanıyla. Seçim kuralı messages/owner-additions.ts'te.
 * Kayıt yoksa, yüklenirken ve hata olursa hiçbir şey çizilmez (hata ve "Tekrar dene" Sorumlunun notu kartında).
 */
export default function RequestAdditions({ state }: Props) {
  if (state.status !== 'ready' || state.sections.additions.length === 0) {
    return null;
  }
  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        Eklenen bilgi
      </Text>
      {state.sections.additions.map((addition) => (
        <View key={addition.id} style={styles.item}>
          <Text style={styles.meta}>{formatDateTime(addition.createdAt)}</Text>
          <Text style={styles.body}>{addition.body}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Talep kartının içinde, açıklamadan ince bir çizgiyle ayrılır.
  section: { gap: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: RENK.cizgi },
  heading: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  item: { gap: 4 },
  meta: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.metin },
});
