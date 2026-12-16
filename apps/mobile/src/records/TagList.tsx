import { StyleSheet, View } from 'react-native';

import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { RENK } from '../giris/tema';

type Props = {
  tags: readonly string[];
};

// 42 · GNL-1.14-T3: kayıt kartı ve detayında etiketler. Küçük hap, satır sarar; etiketsiz kayıtta hiçbir şey çizilmez.
// Ölçüler OffProgramTag'e yakın (12/16 yazı, 4/10 boşluk); renk nötr, tür rozeti ve Program dışı etiketinden ayrışsın.
export default function TagList({ tags }: Props) {
  if (tags.length === 0) return null;
  return (
    <View style={styles.row} accessible accessibilityLabel={`Etiketler: ${tags.join(', ')}`}>
      {tags.map((tag) => (
        <Text key={tag} style={styles.tag} importantForAccessibility="no">
          {`#${tag}`}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    overflow: 'hidden',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    backgroundColor: RENK.bgMuted,
    color: RENK.metin,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: FONT.medium,
  },
});
