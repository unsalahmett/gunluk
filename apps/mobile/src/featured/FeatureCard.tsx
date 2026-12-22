import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassSheet from '../ui/glass/GlassSheet';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import { showToast } from '../ui/toast';
import {
  countFeaturedInSprint,
  FEATURED_LIMIT_DETAIL,
  FEATURED_LIMIT_TITLE,
  featureCardSubtitle,
  featureOutcomeMessage,
  isSprintFull,
  type FeaturedRow,
} from './featured';
import { fetchFeatured, setFeatured } from './featured-api';

type Props = { entryId: string; sprintId: number | null };

type Loaded = { rows: FeaturedRow[] };

/**
 * 05 · GNL-9.2-T2 (AC1, AC3) · Kayıt detayındaki "Öne çıkar" kartı (tasarım GNL-9/10-T0).
 * Görünüş yeni temadan (#189): düz kart, köşe 18 (kazanım notuyla aynı).
 * Öne çıkarılmamışken: gri kutuda boş yıldız, "Öne çıkar", "Kazanım özetinde en üstte görünür · Bu sprintte 4 / 5",
 * sağda ok; karta dokununca öne çıkarılır. Öne çıkarılmışken: turuncu kutuda dolu yıldız, "Öne çıkarıldı",
 * "…görünüyor · Bu sprintte 5 / 5", sağda "Kaldır".
 * Sprint doluysa (ya da veritabanı 23514 dönerse) "Öne çıkarma sınırı" penceresi açılır.
 * Yalnız sahibine, yayındaki kayıtta ve etkin hesapta gösterilir (route karar verir); asıl kural veritabanında.
 * Öne çıkarılanlar okunamazsa ya da tablo henüz yoksa kart gösterilmez.
 */
export default function FeatureCard({ entryId, sprintId }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchFeatured()
      .then(({ rows, available }) => {
        if (!cancelled) setLoaded(available ? { rows } : null);
      })
      .catch((error: unknown) => {
        console.error('Öne çıkarılanlar okunamadı', error);
        if (!cancelled) setLoaded(null);
      });
    return () => {
      cancelled = true;
    };
  }, [entryId]);

  const featured = loaded?.rows.some((row) => row.entryId === entryId) ?? false;
  const sprintCount = loaded ? countFeaturedInSprint(loaded.rows, sprintId) : 0;

  const toggle = useCallback(async () => {
    if (!loaded || busy) return;
    if (isSprintFull(featured, sprintCount)) {
      setLimitOpen(true);
      return;
    }
    const next = !featured;
    setBusy(true);
    const outcome = await setFeatured(entryId, next);
    setBusy(false);
    if (outcome === 'limit') {
      setLimitOpen(true);
      return;
    }
    const message = featureOutcomeMessage(outcome);
    if (message !== null) {
      showToast(message);
      return;
    }
    setLoaded({
      rows: next
        ? [...loaded.rows, { entryId, entryDate: null, sprintId, removed: false }]
        : loaded.rows.filter((row) => row.entryId !== entryId),
    });
    showToast(next ? 'Öne çıkarıldı' : 'Öne çıkarma kaldırıldı');
  }, [busy, entryId, featured, loaded, sprintCount, sprintId]);

  if (!loaded) return null;
  const subtitle = featureCardSubtitle(featured, sprintId, sprintCount);
  const title = featured ? 'Öne çıkarıldı' : 'Öne çıkar';

  return (
    <>
      <Pressable
        testID="record-feature"
        onPress={featured ? undefined : () => void toggle()}
        disabled={featured || busy}
        // Öne çıkarılmışken kart tek öğe sayılmaz: ekran okuyucu içindeki "Kaldır" düğmesine ulaşabilsin.
        accessible={!featured}
        accessibilityRole={featured ? undefined : 'button'}
        accessibilityLabel={`${title}, ${subtitle}`}
        style={({ pressed }) => pressed && !featured && styles.pressed}
      >
        <GlassView variant="flat" radius={18} style={styles.card}>
          <View style={[styles.iconBox, featured && styles.iconBoxOn]}>
            <Icon name="star" color={featured ? RENK.gunlukVurgu : RENK.metin} size={20} filled={featured} />
          </View>
          <View style={styles.text}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          {busy ? (
            <ActivityIndicator color={RENK.metin} />
          ) : featured ? (
            <Pressable
              testID="record-feature-remove"
              onPress={() => void toggle()}
              accessibilityRole="button"
              accessibilityLabel="Öne çıkarmayı kaldır"
              hitSlop={6}
              style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
            >
              <Text style={styles.removeText}>Kaldır</Text>
            </Pressable>
          ) : (
            <Icon name="chevron-right" color={RENK.ikincil} size={20} />
          )}
        </GlassView>
      </Pressable>

      <GlassSheet
        visible={limitOpen}
        title={FEATURED_LIMIT_TITLE}
        description={FEATURED_LIMIT_DETAIL}
        confirmLabel="Tamam"
        confirmTone="primary"
        cancelLabel={null}
        onConfirm={() => setLimitOpen(false)}
        onCancel={() => setLimitOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  pressed: { opacity: 0.7 },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.bgMuted },
  iconBoxOn: { backgroundColor: RENK.yumusak },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  subtitle: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19, color: RENK.ikincil },
  remove: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.yuzey,
    borderWidth: 1,
    borderColor: RENK.kenar,
  },
  removeText: { fontFamily: FONT.bold, fontSize: 15, color: RENK.metin },
});
