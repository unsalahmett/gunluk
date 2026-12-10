import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { textPreview } from '@gunluk/shared';

import type { RecordSummary } from './record-types';
import EntryKindBadge from './EntryKindBadge';
import OffProgramTag from './OffProgramTag';
import {
  OFF_PROGRAM_LABEL,
  formatEditedAt,
  formatProgramDay,
  formatRecordDate,
  formatShortDate,
  kindLabel as labelForKind,
} from './record-labels';

type Props = {
  record: RecordSummary;
  /** Karta dokununca detay açılır (21 · GNL-1.10-T3). */
  onPress?: (record: RecordSummary) => void;
};

// GNL-1.10 AC3: tarih, program günü, tür ve metnin ilk 140 karakteri.
// 23 · GNL-1.2-T4 (AC4): program dışı günde kayıtta "Program dışı gün" etiketi görünür.
// 24 · GNL-1.3-T3: tür etiketi EntryKindBadge (ikon + ad, tasarım sistemi §4.4; Akış ve Profil'le aynı bileşen).
// Görünürlük etiketi yok (GNL-1.8 AC3, PO revizyonu 6 Aralık).
// Görünüm tasarım dosyasından (Demo Tasarımı · Son ekranlar · Profil ve kayıtlarım): beyaz kart, hafif gölge,
// üstte etiketler, metin, altta küçük gri tarih satırı. Metin satır sayısıyla kısılmaz: AC3 ilk 140 karakterin
// tamamını ister (textPreview keser). Beğeni ve yorum sayıları onaylı kapsamda olmadığı için yok.
function RecordCard({ record, onPress }: Props) {
  const programDay = formatProgramDay(record.programDay);
  const kindLabel = labelForKind(record.kind);
  const edited = record.editedAt ? `Düzenlendi · ${formatEditedAt(record.editedAt)}` : null;
  const date = formatRecordDate(record.recordDate);

  return (
    <Pressable
      onPress={onPress ? () => onPress(record) : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${date}, ${kindLabel} kaydı${record.isOffProgram ? `, ${OFF_PROGRAM_LABEL}` : ''}${edited ? `, ${edited}` : ''}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.tags}>
        <EntryKindBadge kind={record.kind} />
        {record.isOffProgram ? <OffProgramTag /> : null}
      </View>

      <Text style={styles.body}>{textPreview(record.body)}</Text>

      <View style={styles.meta}>
        <Text style={styles.metaText}>
          {formatShortDate(record.recordDate)}
          {programDay ? ` · ${programDay}` : ''}
        </Text>
        {/* 32 · GNL-1.12-T3 (AC4): düzenlenen kayıtta etiket ve son düzenleme zamanı. */}
        {edited ? <Text style={styles.metaText}>{edited}</Text> : null}
      </View>
    </Pressable>
  );
}

export default memo(RecordCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
    // Tasarım: 0 5px 35px rgba(30,34,40,0.07)
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: '#212121',
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 2,
  },
  metaText: {
    fontSize: 12,
    lineHeight: 16,
    color: '#60697B',
  },
});
