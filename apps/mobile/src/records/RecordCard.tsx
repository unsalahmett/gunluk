import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { textPreview } from '@gunluk/shared';

import { RENK } from '../giris/tema';
import { useTapGuard } from '../lib/use-tap-guard';
import { FONT } from '../theme/fonts';
import type { RecordSummary } from './record-types';
import EntryKindBadge from './EntryKindBadge';
import OffProgramTag from './OffProgramTag';
import {
  OFF_PROGRAM_LABEL,
  formatEditedAt,
  formatProgramDay,
  formatRecordDate,
  formatTimeOfDay,
  kindLabel as labelForKind,
} from './record-labels';
import Text from '../ui/AppText';

type Props = {
  record: RecordSummary;
  /** Karta dokununca detay açılır (21 · GNL-1.10-T3). */
  onPress?: (record: RecordSummary) => void;
};

// Kayıt kartı (docs/tasarim/design-rules.md §7): beyaz, köşe 18, yumuşak gölge; üstte tür etiketi, metin (3 satır), altta saat.
// Listede görsel küçük resmi verisi yok (RecordSummary'de görsel yok); tasarımdaki küçük resim ve sayılar uygulanmadı.
// 23 · GNL-1.2-T4 (AC4): program dışı günde "Program dışı gün" etiketi. 32 · GNL-1.12-T3 (AC4): düzenlenen kayıtta etiket.
function RecordCard({ record, onPress }: Props) {
  const tap = useTapGuard();
  const programDay = formatProgramDay(record.programDay);
  const kindLabel = labelForKind(record.kind);
  const edited = record.editedAt ? `Düzenlendi · ${formatEditedAt(record.editedAt)}` : null;
  const date = formatRecordDate(record.recordDate);
  const time = formatTimeOfDay(record.createdAt);

  return (
    <Pressable
      onTouchStart={tap.onTouchStart}
      onTouchMove={tap.onTouchMove}
      onPress={onPress ? tap.guard(() => onPress(record)) : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${date}, ${time}, ${kindLabel} kaydı${record.isOffProgram ? `, ${OFF_PROGRAM_LABEL}` : ''}${edited ? `, ${edited}` : ''}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.tags}>
        <EntryKindBadge kind={record.kind} />
        {record.isOffProgram ? <OffProgramTag /> : null}
      </View>

      <Text style={styles.body} numberOfLines={3}>
        {textPreview(record.body)}
      </Text>

      <View style={styles.meta}>
        <Text style={styles.metaText}>
          {time}
          {programDay ? ` · ${programDay}` : ''}
        </Text>
        {edited ? <Text style={styles.metaText}>{edited}</Text> : null}
      </View>
    </Pressable>
  );
}

export default memo(RecordCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: RENK.yuzey,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  pressed: { opacity: 0.7 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.metin },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2 },
  metaText: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
});
