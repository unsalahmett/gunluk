import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';
import { KIND_STYLES } from './EntryKindBadge';

// Kayıt detayında kazanım (R · T-09): kaydın kazanım alanı (gunluk.entries.gain).
export default function GainNote({ gain }: { gain: string }) {
  const tone = KIND_STYLES.experience;
  return (
    <View style={[styles.card, { backgroundColor: tone.background }]} accessibilityLabel={`Kazanım: ${gain}`}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Icon name="star" color={tone.color} size={13} bold />
        </View>
        <Text style={[styles.label, { color: tone.color }]}>Kazanım</Text>
      </View>
      <Text style={styles.text} selectable>
        {gain}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, padding: 14, gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: FONT.bold, fontSize: 13, letterSpacing: 0.2 },
  text: { fontFamily: FONT.medium, fontSize: 16, lineHeight: 23, color: RENK.metin },
});
