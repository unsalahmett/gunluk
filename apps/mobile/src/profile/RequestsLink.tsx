import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { fetchOwnOpenCount } from '../requests/own-requests-query';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';

type Accent = { color: string; soft: string };

/**
 * Profil'deki "Talep ve Geri Bildirimler" kartı (34 · GNL-2.R2): kişinin sonuçlanmamış talep sayısı yanında. Dokununca talepler
 * sayfası açılır. Sayı okunamazsa satır yine görünür, sayısız (hata kaydedilir).
 */
export default function RequestsLink({ accent }: { accent: Accent }) {
  const { data: open, reload } = useAsyncData(fetchOwnOpenCount);
  useReloadOnFocus(reload);
  const subtitle = open === null ? 'Taleplerin' : open > 0 ? `${open} talep sonuç bekliyor` : 'Bekleyen talep yok';

  return (
    <Pressable
      testID="profile-requests"
      onPress={() => router.push('/requests')}
      accessibilityRole="button"
      accessibilityLabel={`Talep ve Geri Bildirimler, ${subtitle}`}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <GlassView variant="flat" radius={28} style={styles.card}>
        <View style={[styles.iconBox, { backgroundColor: accent.soft }]}>
          <Icon name="chat" color={accent.color} size={22} bold />
        </View>
        <View style={styles.text}>
          <Text style={styles.title}>Talep ve Geri Bildirimler</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        {open ? (
          <View style={styles.count} importantForAccessibility="no-hide-descendants">
            <Text style={styles.countText}>{open}</Text>
          </View>
        ) : null}
        <Icon name="chevron-right" color={RENK.ikincil} size={20} />
      </GlassView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18 },
  iconBox: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  subtitle: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  count: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 8,
    borderRadius: 13,
    backgroundColor: RENK.turuncuAcik,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: FONT.bold, fontSize: 13, color: RENK.turuncuUstu },
});
