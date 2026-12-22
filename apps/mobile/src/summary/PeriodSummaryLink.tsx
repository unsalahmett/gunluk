import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { supabase } from '../lib/supabase';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { CARD_SHADOW } from '../ui/card-shadow';
import Icon from '../ui/Icon';
import { ALL_PERIOD_KEY, buildPeriods } from './period-options';
import { fetchStartedSprints, rangeParams, todayIstanbul } from './period-summary-query';
import { countFeaturedInRange, summaryLinkSubtitle } from '../featured/featured';
import { fetchFeatured } from '../featured/featured-api';

type LinkInfo = { periodName: string; entryCount: number; featuredCount: number };

/** Özetin kapsamı (revize 20 Aralık: programın tamamı) ve kayıt sayısı: kartın alt satırı ("Programın tamamı · 14 kayıt"). */
async function fetchLinkInfo(): Promise<LinkInfo> {
  const today = todayIstanbul();
  const periods = buildPeriods(await fetchStartedSprints(today), today);
  const period = periods.find((item) => item.key === ALL_PERIOD_KEY) ?? periods[0];
  const { data, error } = await supabase.schema('gunluk').rpc('my_period_summary', rangeParams(period));
  if (error) throw error;
  const rows = (data ?? []) as { entry_count: number }[];
  // 05 · GNL-9.2-T2: "N öne çıkan". Okunamazsa ya da tablo yoksa 0 (satır kayıt sayısıyla kalır).
  const featuredCount = await fetchFeatured()
    .then((featured) => countFeaturedInRange(featured.rows, period.from, period.to))
    .catch((featuredError: unknown) => {
      console.error('Profil: öne çıkanlar okunamadı', featuredError);
      return 0;
    });
  return { periodName: period.name, entryCount: rows.reduce((sum, row) => sum + row.entry_count, 0), featuredCount };
}

/**
 * 03 · GNL-9.1-T2: Profil'deki "Kazanım özeti" kartı (tasarım GNL-9/10-T0). Dokununca Kazanım özeti açılır.
 * Alt satır okunamazsa kart yine görünür, yalnız başlıkla (hata kaydedilir). Öne çıkan varsa ", N öne çıkan" (05 · GNL-9.2-T2, tasarım: "Sprint 3 · 14 kayıt, 5 öne çıkan").
 */
export default function PeriodSummaryLink() {
  const { data, reload } = useAsyncData(fetchLinkInfo);
  useReloadOnFocus(reload);
  const subtitle = data ? summaryLinkSubtitle(data.periodName, data.entryCount, data.featuredCount) : null;

  return (
    <Pressable
      testID="profile-period-summary"
      onPress={() => router.push('/period-summary')}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `Kazanım özeti, ${subtitle}` : 'Kazanım özeti'}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.iconBox}>
        <Icon name="star" color={RENK.gunlukVurgu} size={20} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>Kazanım özeti</Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron-right" color={RENK.metin} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: '#FFF8EC',
    ...CARD_SHADOW,
  },
  pressed: { opacity: 0.7 },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.yumusak },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  subtitle: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19, color: RENK.ikincil },
});
