import { StyleSheet, View } from 'react-native';

import Icon, { type IconName } from '../ui/Icon';
import { kindLabel } from './record-labels';
import type { RecordKind } from './record-types';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';

// Kayıt türü renkleri ve ikonları (tasarım sistemi §4.4). Tür paleti durum paletinden ayrıdır;
// renk tek başına anlam taşımaz: her tür ikon + metinle gösterilir.
// Revizyon task 11 (yerel prototip, PDF önerisi): üç renk. Etkileşim ve anı mor, Deneyim ve öğrenme yeşil,
// Yapılan iş veya faaliyet amber. Eski Anı ve Öğrenme kayıtları gruplarının rengini alır.
const INTERACTION = { background: '#EFE7FB', color: '#6A3FB2', icon: 'chat' } as const;
const EXPERIENCE = { background: '#E2F5E8', color: '#1E7A49', icon: 'star' } as const;
const WORK = { background: '#FFF0D9', color: '#9A5A00', icon: 'check' } as const;
export const KIND_STYLES: Record<RecordKind, { background: string; color: string; icon: IconName }> = {
  work_done: WORK,
  learning: EXPERIENCE,
  interaction: INTERACTION,
  experience: EXPERIENCE,
  memory: INTERACTION,
};

type EntryKindBadgeProps = {
  kind: RecordKind;
};

/** Kayıt türü etiketi (24 · GNL-1.3-T3): ikon + tür adı, türe özel zemin ve yazı rengiyle. */
export default function EntryKindBadge({ kind }: EntryKindBadgeProps) {
  const { background, color, icon } = KIND_STYLES[kind];
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Icon name={icon} color={color} size={13} bold />
      {/* Android'de kalın yazı ölçüsü kısa kalıp "Yapılan iş veya faaliyet" ikinci satıra kayıyor, görünmüyordu: tek satır. */}
      <Text style={[styles.label, { color }]} numberOfLines={1}>
        {kindLabel(kind)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingVertical: 5,
    paddingLeft: 10,
    paddingRight: 12,
  },
  label: {
    flexShrink: 0,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FONT.bold,
  },
});
