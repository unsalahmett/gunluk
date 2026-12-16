import { StyleSheet, View } from 'react-native';

import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';

type Props = {
  /** Program ekibinin yazdığı gerekçe; boşsa gerekçe satırı çıkmaz. */
  reason: string;
};

export const REMOVED_LABEL = 'Yayından kaldırıldı';

// 04 · GNL-8.2-T2: program ekibi kaydı yayından kaldırdıysa sahibi Günlüğüm'de ve detayda bilgiyi ve gerekçeyi görür.
// Ayrı bildirim yok. Kart ve detay ortak. Renkler 4,5:1 üstünde (koyu kırmızı yazı, açık kırmızı zemin).
export default function RemovedNotice({ reason }: Props) {
  return (
    <View style={styles.box} accessibilityLabel={reason ? `${REMOVED_LABEL}. Gerekçe: ${reason}` : REMOVED_LABEL}>
      <Text style={styles.title}>{REMOVED_LABEL}</Text>
      {reason ? <Text style={styles.reason}>Gerekçe: {reason}</Text> : null}
      <Text style={styles.hint}>Bu kaydı yalnız sen ve program ekibi görüyorsunuz.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
    backgroundColor: '#FDECEC',
  },
  title: {
    fontFamily: FONT.bold,
    fontSize: 13,
    lineHeight: 18,
    color: '#A11B1B',
  },
  reason: {
    fontFamily: FONT.regular,
    fontSize: 14,
    lineHeight: 20,
    color: '#5C1010',
  },
  hint: {
    fontFamily: FONT.regular,
    fontSize: 12,
    lineHeight: 16,
    color: '#5C1010',
  },
});
