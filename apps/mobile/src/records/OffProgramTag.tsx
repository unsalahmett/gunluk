import { StyleSheet } from 'react-native';

import { OFF_PROGRAM_LABEL } from './record-labels';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';

// 23 · GNL-1.2-T4 (AC4): program dışı günde açılan kayıtta "Program dışı gün" etiketi. Kart ve detay ortak.
// Tasarımdaki ikincil etiket (amber zemin, koyu kahve yazı; 4,5:1 üstünde), tür rozetiyle aynı ölçülerde.
export default function OffProgramTag() {
  return <Text style={styles.tag}>{OFF_PROGRAM_LABEL}</Text>;
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    backgroundColor: '#FFF1DC',
    color: '#8A5300',
    fontSize: 12,
    lineHeight: 16,
    fontFamily: FONT.bold,
  },
});
