import { StyleSheet, View } from 'react-native';

import Icon, { type IconName } from '../ui/Icon';
import { kindLabel } from './record-labels';
import type { RecordKind } from './record-types';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';

// Kayıt türü renkleri ve ikonları (tasarım sistemi §4.4). Tür paleti durum paletinden ayrıdır;
// renk tek başına anlam taşımaz: her tür ikon + metinle gösterilir.
export const KIND_STYLES: Record<RecordKind, { background: string; color: string; icon: IconName }> = {
  work_done: { background: '#EFEAFE', color: '#5B3FB8', icon: 'check' },
  learning: { background: '#E0F4F1', color: '#11695E', icon: 'book' },
  interaction: { background: '#FDE8F0', color: '#A1305E', icon: 'chat' },
  experience: { background: '#E7EEFB', color: '#2F57A8', icon: 'star' },
  memory: { background: '#F7EAE3', color: '#8A4A2B', icon: 'flag' },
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
      <Text style={[styles.label, { color }]}>{kindLabel(kind)}</Text>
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
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FONT.bold,
  },
});
