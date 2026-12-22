import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import type { FeedImages } from '../feed/feed-images';
import FeedImageStack from '../feed/FeedImageStack';
import { RENK } from '../giris/tema';
import { useTapGuard } from '../lib/use-tap-guard';
import { KIND_STYLES } from '../records/EntryKindBadge';
import OffProgramTag from '../records/OffProgramTag';
import RemovedNotice, { REMOVED_LABEL } from '../records/RemovedNotice';
import TagList from '../records/TagList';
import {
  OFF_PROGRAM_LABEL,
  formatCreatedAt,
  formatTimeOfDay,
  kindLabel as labelForKind,
} from '../records/record-labels';
import type { RecordSummary } from '../records/record-types';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';

/** Kapalı katın görünen yüksekliği: yalnız başlık satırı (tür ikonu ve adı). */
export const LAYER_VISIBLE = 60;
/** Kapalı kat bir alttakinin altına bu kadar girer; katlar üst üste binmiş görünür. */
export const LAYER_OVERLAP = 18;
/** Açık kartlar arası boşluk. */
export const LAYER_GAP = 12;


type Props = {
  record: RecordSummary;
  images?: FeedImages;
  /** Kapalı kat: yalnız başlık satırı görünür, altı bir sonraki katın altında kalır. */
  folded: boolean;
  /** Önceki kart kapalı mı? Öyleyse bu kart onun altına biner. */
  afterFolded: boolean;
  first: boolean;
  onMeasure: (id: string, height: number) => void;
  /** Kapalı kata dokununca kat açılır. */
  onOpen: (id: string) => void;
  /** Açık karta dokununca kayıt detayı açılır. */
  onPress: (record: RecordSummary) => void;
};

/**
 * Günlük'te seçili günün kayıt kartı, katmanlı görünüm (yerel tasarım denemesi). Kart türün yumuşak renginde bir kattır
 * (tasarım kuralları §4.4 tür paleti); kapalıyken yalnız başlık satırı görünür ve katlar üst üste biner.
 */
export default function LayeredRecordCard({ record, images, folded, afterFolded, first, onMeasure, onOpen, onPress }: Props) {
  const tap = useTapGuard();
  const kind = KIND_STYLES[record.kind];
  const kindLabel = labelForKind(record.kind);
  const time = formatTimeOfDay(record.createdAt);
  // Kartta yalnız paylaşılma tarihi-saati; program günü ve düzenlenme bilgisi kayıt detayında.
  const sharedAt = formatCreatedAt(record.createdAt);
  const imageCount = images?.count ?? 0;

  const label = [
    `${time}, ${kindLabel} kaydı`,
    record.isOffProgram ? OFF_PROGRAM_LABEL : null,
    imageCount > 0 ? `${imageCount} görsel` : null,
    record.removalReason !== null ? REMOVED_LABEL : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={[styles.layer, first ? null : { marginTop: afterFolded ? -LAYER_OVERLAP : LAYER_GAP }]}>
      <Pressable
        onTouchStart={tap.onTouchStart}
        onTouchMove={tap.onTouchMove}
        onPress={tap.guard(() => (folded ? onOpen(record.id) : onPress(record)))}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={folded ? 'Kaydı açar' : 'Kaydın detayını açar'}
        style={({ pressed }) => [styles.clip, folded && styles.folded, pressed && styles.pressed]}
      >
        <View
          style={[styles.card, { backgroundColor: kind.background }]}
          onLayout={(event: LayoutChangeEvent) => onMeasure(record.id, event.nativeEvent.layout.height)}
        >
          <View style={styles.header}>
            <View style={styles.kindIcon}>
              <Icon name={kind.icon} color={kind.color} size={16} bold />
            </View>
            <Text style={[styles.kindText, { color: kind.color }]} numberOfLines={1}>
              {kindLabel}
            </Text>
            {record.isOffProgram ? <OffProgramTag /> : null}
          </View>

          {record.removalReason !== null ? <RemovedNotice reason={record.removalReason} /> : null}

          <View style={styles.bodyRow}>
            {/* Metin görselin üst hizasından başlar, tarih alt hizasında biter. */}
            <View style={styles.bodyText}>
              <View style={styles.bodyTop}>
                <Text style={styles.body} numberOfLines={imageCount > 0 ? 3 : 4}>
                  {record.body.trim()}
                </Text>
                <TagList tags={record.tags} />
              </View>
              <Text style={styles.sharedAt}>{sharedAt}</Text>
            </View>
            {imageCount > 0 ? <FeedImageStack uris={images?.previewUris ?? []} count={imageCount} size="compact" /> : null}
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // Gölge dış katta, kırpma içte (iOS kırpılan görünümün gölgesini de keser). Gölge hafif yukarı düşer ki
  // üstteki katın kenarı alttakinden ayrışsın.
  layer: {
    borderRadius: 18,
    backgroundColor: RENK.yuzey,
    shadowColor: '#1E2228',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -3 },
    elevation: 2,
  },
  clip: { borderRadius: 18, overflow: 'hidden' },
  folded: { height: LAYER_VISIBLE + LAYER_OVERLAP },
  pressed: { opacity: 0.85 },
  card: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 36 },
  kindIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  kindText: { flexShrink: 1, fontFamily: FONT.bold, fontSize: 16, lineHeight: 20 },
  bodyRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  bodyText: { flex: 1, minWidth: 0, justifyContent: 'space-between', gap: 8 },
  bodyTop: { gap: 8 },
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 23, color: RENK.metin },
  sharedAt: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
});
