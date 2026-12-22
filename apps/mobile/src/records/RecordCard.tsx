import { memo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { formatDayMonth } from '../calendar/calendar-grid';
import type { FeedImages } from '../feed/feed-images';
import { RENK } from '../giris/tema';
import { useTapGuard } from '../lib/use-tap-guard';
import { FONT } from '../theme/fonts';
import type { RecordSummary } from './record-types';
import EntryKindBadge from './EntryKindBadge';
import OffProgramTag from './OffProgramTag';
import RemovedNotice, { REMOVED_LABEL } from './RemovedNotice';
import TagList from './TagList';
import {
  OFF_PROGRAM_LABEL,
  formatEditedAt,
  formatProgramDay,
  formatRecordDate,
  formatTimeOfDay,
  kindLabel as labelForKind,
} from './record-labels';
import Icon from '../ui/Icon';
import Text from '../ui/AppText';

type Props = {
  record: RecordSummary;
  /** Karta dokununca detay açılır (21 · GNL-1.10-T3). */
  onPress?: (record: RecordSummary) => void;
  /** Kaydın görselleri (03 · GNL-4.1-T2 AC3). Verilmezse ya da görsel yoksa görsel alanı yer kaplamaz. */
  images?: FeedImages;
  /** Birden çok günü kapsayan listede (Kazanım özeti) saatin önünde gün de yazar: "11 Aralık · 15:20". */
  showDate?: boolean;
  /** Kazanım özetindeki öne çıkan kayıt: tür etiketinin yanında turuncu yıldız (05 · GNL-9.2-T2, tasarım GNL-9/10-T0). */
  featured?: boolean;
};

/** Görselin kenarı (px). Tasarım kuralları §7 "Kayıt kartı · Günlük": solda 92 px görsel. */
const IMAGE_SIZE = 92;

// Kayıt kartı (docs/tasarim/design-rules.md §7): beyaz, köşe 18, yumuşak gölge; üstte tür etiketi, metin (3 satır), altta saat.
// Metin karakterle değil yalnız satırla kesilir (AC3: ilk 3 satır); 3. satır dolunca "…" çıkar.
// 03 · GNL-4.1-T2 AC3 (12 Aralık revizesi): görsel varsa solda ilk görsel büyük; birden fazlaysa toplam sayısı yazar
// (AC3: 3 görselli kayıtta "3"). Görselsiz kayıtta görsel alanı yer kaplamaz. Görsel okunamaz ya da açılamazsa
// alan boş kalmaz, yerine yedek görsel ikonu çizilir.
// 23 · GNL-1.2-T4 (AC4): program dışı günde "Program dışı gün" etiketi. 32 · GNL-1.12-T3 (AC4): düzenlenen kayıtta etiket.
// 04 · GNL-8.2-T2: yayından kaldırılan kayıtta bilgi ve gerekçe kartın üstünde.
function RecordCard({ record, onPress, images, showDate = false, featured = false }: Props) {
  const tap = useTapGuard();
  const programDay = formatProgramDay(record.programDay);
  const kindLabel = labelForKind(record.kind);
  const edited = record.editedAt ? `Düzenlendi · ${formatEditedAt(record.editedAt)}` : null;
  const date = formatRecordDate(record.recordDate);
  const time = formatTimeOfDay(record.createdAt);
  const imageCount = images?.count ?? 0;
  // Yalnız ilk görsel gösterilir; onun adresi alınamadıysa ikinci görsel yerine yedek ikon çizilir.
  const imageUri = images?.coverUri ?? undefined;
  // Açılamayan adres hatırlanır; ekrana dönülünce yeni imzalı adres gelirse görsel yeniden denenir.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = imageUri !== undefined && imageUri !== failedUri;
  const imageLabel = imageCount === 0 ? '' : `, ${imageCount} görsel`;

  return (
    <Pressable
      onTouchStart={tap.onTouchStart}
      onTouchMove={tap.onTouchMove}
      onPress={onPress ? tap.guard(() => onPress(record)) : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${date}, ${time}, ${kindLabel} kaydı${featured ? ', öne çıkan' : ''}${record.isOffProgram ? `, ${OFF_PROGRAM_LABEL}` : ''}${imageLabel}${record.tags.length > 0 ? `, Etiketler: ${record.tags.join(', ')}` : ''}${edited ? `, ${edited}` : ''}${record.removalReason !== null ? `, ${REMOVED_LABEL}` : ''}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {imageCount > 0 ? (
        <View style={styles.image} testID="record-card-image">
          {showImage ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.imageFill}
              onError={() => setFailedUri(imageUri)}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <View style={styles.imageFallback} testID="record-card-image-fallback">
              <Icon name="image" color={RENK.ikincil} size={28} />
            </View>
          )}
          {imageCount > 1 ? (
            <View style={styles.count}>
              <Text style={styles.countText}>{imageCount}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.content}>
        {record.removalReason !== null ? <RemovedNotice reason={record.removalReason} /> : null}
        <View style={styles.tags}>
          <EntryKindBadge kind={record.kind} />
          {featured ? (
            <View style={styles.featuredStar} testID="record-card-featured">
              <Icon name="star" color={RENK.gunlukVurgu} size={16} filled />
            </View>
          ) : null}
          {record.isOffProgram ? <OffProgramTag /> : null}
        </View>

        <Text style={styles.body} numberOfLines={3}>
          {record.body.trim()}
        </Text>

        <TagList tags={record.tags} />

        <View style={styles.meta}>
          <Text style={styles.metaText}>
            {showDate ? `${formatDayMonth(record.recordDate)} · ${time}` : time}
            {programDay ? ` · ${programDay}` : ''}
          </Text>
          {edited ? <Text style={styles.metaText}>{edited}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

export default memo(RecordCard);

const styles = StyleSheet.create({
  featuredStar: { justifyContent: 'center' },
  card: {
    backgroundColor: RENK.yuzey,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  pressed: { opacity: 0.7 },
  image: { width: IMAGE_SIZE, height: IMAGE_SIZE, borderRadius: 12, overflow: 'hidden', backgroundColor: RENK.bgMuted },
  imageFill: { width: '100%', height: '100%' },
  imageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Birden fazla görselde toplam sayı görselin sağ alt köşesinde.
  count: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    minWidth: 26,
    paddingHorizontal: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(33,33,33,0.72)',
    alignItems: 'center',
  },
  countText: { fontFamily: FONT.bold, fontSize: 12, lineHeight: 18, color: '#FFFFFF' },
  content: { flex: 1, minWidth: 0, gap: 8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.metin },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2 },
  metaText: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
});
