import { forwardRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import EntryKindBadge from '../records/EntryKindBadge';
import type { RecordKind } from '../records/record-types';
import { FONT } from '../theme/fonts';
import { TYPE } from '../theme/typography';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';
import type { ShareCardData } from './share-card';

type Props = { data: ShareCardData<RecordKind> };

/** Görselin genişliği (pt); telefonda paylaşılınca 3x çözünürlükle PNG olur. */
export const SHARE_CARD_WIDTH = 340;

/**
 * 06 · GNL-9.3-T1 · Paylaşılacak görselin şablonu (tasarım GNL-9/10-T0, 8–9. ekran).
 * Üstte "Divizyon Günlüğü" ve dönem; iki sayı kartı (kayıt, program günü); altta "Öne çıkanlar" (en çok 5 metin) ya da
 * öne çıkan yoksa "Türlere göre" dağılım. Fotoğraf ve kişi adı yoktur (AC2).
 * Görünüş yeni temadan (#189, #192): kâğıt zemin, kart yüzeyleri, Nunito kademeleri, amber vurgu.
 * Bu görünüm ekranda önizleme olarak da gösterilir; görsel, aynı görünümün PNG'ye çevrilmesiyle oluşur.
 */
const ShareCard = forwardRef<ComponentRef<typeof View>, Props>(function ShareCard({ data }, ref) {
  return (
    <View ref={ref} collapsable={false} style={styles.card} testID="share-card">
      <View style={styles.header}>
        <Text style={styles.brand}>Divizyon Günlüğü</Text>
        <View style={styles.periodPill}>
          <Text style={styles.periodText} numberOfLines={1}>
            {data.periodTitle}
          </Text>
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{data.entryCount}</Text>
          <Text style={styles.statLabel}>kayıt</Text>
        </View>
        {data.dayCounter !== null ? (
          <View style={styles.stat}>
            <Text style={styles.statValue}>{data.dayCounter}</Text>
            <Text style={styles.statLabel}>program günü</Text>
          </View>
        ) : null}
      </View>

      {data.highlights.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Öne çıkanlar</Text>
          {data.highlights.map((text, index) => (
            <View key={index} style={styles.row}>
              <Icon name="star" color={RENK.gunlukVurgu} size={16} filled />
              <Text style={styles.rowText}>{text}</Text>
            </View>
          ))}
        </>
      ) : data.kinds.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Türlere göre</Text>
          {data.kinds.map((item) => (
            <View key={item.kind} style={[styles.row, styles.kindRow]}>
              <EntryKindBadge kind={item.kind} />
              <Text style={styles.kindCount}>{item.count}</Text>
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
});

export default ShareCard;

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    padding: 18,
    gap: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: RENK.rule,
    backgroundColor: RENK.paper,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  brand: { ...TYPE.bodyL, fontFamily: FONT.black, color: RENK.ink },
  periodPill: { flexShrink: 1, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: RENK.yumusak },
  periodText: { ...TYPE.meta, color: RENK.aink },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 18, backgroundColor: RENK.card },
  statValue: { ...TYPE.title, color: RENK.ink },
  statLabel: { ...TYPE.meta, color: RENK.soft },
  sectionTitle: { ...TYPE.meta, marginTop: 4, color: RENK.soft },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: RENK.card,
  },
  rowText: { ...TYPE.body, flex: 1, color: RENK.ink },
  kindRow: { justifyContent: 'space-between' },
  kindCount: { ...TYPE.section, color: RENK.ink },
});
